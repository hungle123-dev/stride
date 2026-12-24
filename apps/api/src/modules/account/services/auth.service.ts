import { randomBytes } from 'node:crypto'
import { AppError, fieldError } from '../../../shared/infra/app-error.ts'
import { LOGIN_RATE_LIMIT, retryAfterSeconds } from '../../../shared/models/rate-limit.ts'
import { UniqueViolationError } from '../../../shared/repositories/transaction.repository.ts'
import type { LoginInput, RegisterInput } from '../http/auth.schema.ts'
import { hashPassword, verifyPassword } from '../infra/password.ts'
import { deleteHits, incrementHits } from '../repositories/rate-limit.repository.ts'
import { findUserByEmail, insertUser } from '../repositories/user.repository.ts'
import { startSession, type ClientInfo, type Session } from './session.service.ts'

/** Dữ liệu đã kiểm, máy khách gửi và thời điểm của một yêu cầu đăng ký hay đăng nhập. */
export interface AuthRequest<I> {
  input: I
  client: ClientInfo
  now: Date
}

const emailTaken = () => fieldError('email', 'Email này đã được dùng để đăng ký', 'EMAIL_TAKEN')

/**
 * Đăng ký rồi đăng nhập luôn (FR-AUTH-01). Vai trò luôn là CUSTOMER vì không có đường nào
 * đưa `role` từ request vào đây (FR-AUTH-07).
 */
export async function register({
  input,
  client,
  now,
}: AuthRequest<RegisterInput>): Promise<Session> {
  // Kiểm tra trước để khỏi tốn một lần băm argon2 khi email đã có
  if ((await findUserByEmail(input.email)) !== null) throw emailTaken()
  const passwordHash = await hashPassword(input.password)
  try {
    const user = await insertUser({ email: input.email, fullName: input.fullName, passwordHash })
    return await startSession({ user, client, now })
  } catch (error) {
    // Hai request đăng ký cùng email lọt qua bước kiểm tra trên: UNIQUE chặn request sau
    if (error instanceof UniqueViolationError) throw emailTaken()
    throw error
  }
}

/**
 * Chuỗi băm của một mật khẩu không ai biết, để kiểm khi email không tồn tại: đăng nhập
 * bằng email lạ cũng tốn một lần argon2 như sai mật khẩu, nên không đo được thời gian
 * phản hồi để dò email nào đã đăng ký. Tạo một lần, lúc cần.
 */
let dummyHash: Promise<string> | undefined
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(32).toString('base64url')))

/**
 * NFR-05: đếm mọi lần thử mật khẩu theo `key`, kể cả lần đúng, và đếm trước khi băm, để các
 * request đồng thời không lọt qua và lần bị chặn không tốn argon2. Đăng nhập dùng cặp email + IP
 * nên kẻ gian không khoá được tài khoản của người khác từ máy mình.
 */
export async function guardPasswordAttempt(key: string, now: Date): Promise<void> {
  const { hits, windowStart } = await incrementHits(key, LOGIN_RATE_LIMIT.windowMs, now)
  if (hits <= LOGIN_RATE_LIMIT.max) return
  const retryAfter = retryAfterSeconds(windowStart, LOGIN_RATE_LIMIT.windowMs, now)
  throw new AppError('TOO_MANY_REQUESTS', {
    detail: 'Bạn đã nhập sai quá nhiều lần. Hãy thử lại sau ít phút.',
    headers: { 'Retry-After': String(retryAfter) },
  })
}

/** FR-AUTH-02, 03: sai email hay sai mật khẩu đều cùng một lỗi. */
export async function login({ input, client, now }: AuthRequest<LoginInput>): Promise<Session> {
  const attemptKey = `login:${input.email.toLowerCase()}:${client.ip ?? 'unknown'}`
  await guardPasswordAttempt(attemptKey, now)
  const user = await findUserByEmail(input.email)
  const passwordOk = await verifyPassword(
    user?.passwordHash ?? (await getDummyHash()),
    input.password,
  )
  if (user === null || !passwordOk) {
    throw new AppError('INVALID_CREDENTIALS', { detail: 'Email hoặc mật khẩu không đúng.' })
  }
  await deleteHits(attemptKey)
  return startSession({ user, client, now })
}
