import { randomBytes } from 'node:crypto'
import { LOGIN_RATE_LIMIT, retryAfterSeconds } from '../models/rate-limit.ts'
import { clearHits, recordHit } from '../repositories/rate-limit.repository.ts'
import { findUserByEmail, insertUser } from '../repositories/user.repository.ts'
import { AppError } from '../utils/app-error.ts'
import { hashPassword, verifyPassword } from '../utils/password.ts'
import type { LoginInput, RegisterInput } from '../validators/auth.schema.ts'
import { startSession, type ClientInfo, type Session } from './session.service.ts'

/**
 * Đăng ký rồi đăng nhập luôn (FR-AUTH-01). Vai trò luôn là CUSTOMER vì không có đường nào
 * đưa `role` từ request vào đây (FR-AUTH-07).
 */
export async function register(
  input: RegisterInput,
  client: ClientInfo,
  now: Date = new Date(),
): Promise<Session> {
  const emailTaken = () =>
    new AppError('EMAIL_TAKEN', 409, { detail: 'Email này đã được dùng để đăng ký' })
  // Kiểm tra trước để khỏi tốn một lần băm argon2 khi email đã có
  if ((await findUserByEmail(input.email)) !== null) throw emailTaken()
  const passwordHash = await hashPassword(input.password)
  const user = await insertUser({ email: input.email, fullName: input.fullName, passwordHash })
  if (user === null) throw emailTaken()
  return startSession(user, client, now)
}

/**
 * Chuỗi băm của một mật khẩu không ai biết, để kiểm khi email không tồn tại: đăng nhập
 * bằng email lạ cũng tốn một lần argon2 như sai mật khẩu, nên không đo được thời gian
 * phản hồi để dò email nào đã đăng ký. Tạo một lần, lúc cần.
 */
let dummyHash: Promise<string> | undefined
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(32).toString('base64url')))

/**
 * NFR-05: đếm mọi lần thử theo email + IP, kể cả lần đúng, và đếm trước khi băm, để các
 * request đồng thời không lọt qua và lần bị chặn không tốn argon2. Theo cặp email + IP nên
 * kẻ gian không khoá được tài khoản của người khác từ máy mình.
 */
async function guardLoginAttempt(key: string, now: Date): Promise<void> {
  const { hits, windowStart } = await recordHit(key, LOGIN_RATE_LIMIT.windowMs, now)
  if (hits <= LOGIN_RATE_LIMIT.max) return
  const retryAfter = retryAfterSeconds(windowStart, LOGIN_RATE_LIMIT.windowMs, now)
  throw new AppError('TOO_MANY_REQUESTS', 429, {
    detail: 'Bạn đã đăng nhập sai quá nhiều lần, hãy thử lại sau',
    headers: { 'Retry-After': String(retryAfter) },
  })
}

/** FR-AUTH-02, 03: sai email hay sai mật khẩu đều cùng một lỗi. */
export async function login(
  input: LoginInput,
  client: ClientInfo,
  now: Date = new Date(),
): Promise<Session> {
  const attemptKey = `login:${input.email.toLowerCase()}:${client.ip ?? 'unknown'}`
  await guardLoginAttempt(attemptKey, now)
  const user = await findUserByEmail(input.email)
  const passwordOk = await verifyPassword(
    user?.passwordHash ?? (await getDummyHash()),
    input.password,
  )
  if (user === null || !passwordOk) {
    throw new AppError('INVALID_CREDENTIALS', 401, { detail: 'Email hoặc mật khẩu không đúng' })
  }
  await clearHits(attemptKey)
  return startSession(user, client, now)
}
