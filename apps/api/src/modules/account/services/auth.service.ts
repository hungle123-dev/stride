import { randomBytes } from 'node:crypto'
import { AppError, fieldError } from '../../../shared/infra/app-error.ts'
import {
  clientKey,
  LOGIN_EMAIL_RATE_LIMIT,
  LOGIN_IP_RATE_LIMIT,
  REGISTER_RATE_LIMIT,
} from '../../../shared/models/rate-limit.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { clearAttempts, guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import type { LoginInput, RegisterInput } from '../http/auth.schema.ts'
import { hashPassword, verifyPassword } from '../infra/password.ts'
import { findUserByEmail, findUserById, insertUser } from '../repositories/user.repository.ts'
import { queueEmailVerification } from './email-verification.service.ts'
import { startSession, type ClientInfo, type Session } from './session.service.ts'
import { assertSecondFactor } from './two-factor.service.ts'

/** Dữ liệu đã kiểm, máy khách gửi và thời điểm của một yêu cầu đăng ký hay đăng nhập. */
export interface AuthRequest<I> {
  input: I
  client: ClientInfo
  now: Date
}

export const EMAIL_TAKEN = {
  code: 'EMAIL_TAKEN',
  detail: 'Email này đã được dùng để đăng ký',
} as const

/**
 * Đăng ký rồi đăng nhập luôn (FR-AUTH-01). Vai trò luôn là CUSTOMER vì không có đường nào
 * đưa `role` từ request vào đây (FR-AUTH-07).
 */
export async function register({
  input,
  client,
  now,
}: AuthRequest<RegisterInput>): Promise<Session> {
  await guardAttempt(`register:${clientKey(client.ip)}`, now, REGISTER_RATE_LIMIT)
  // Kiểm tra trước để khỏi tốn một lần băm argon2 khi email đã có
  if ((await findUserByEmail(input.email)) !== null) {
    throw fieldError('email', EMAIL_TAKEN.detail, EMAIL_TAKEN.code)
  }
  const passwordHash = await hashPassword(input.password)
  const create = () =>
    runInTransaction(async (db) => {
      const data = { email: input.email, fullName: input.fullName, passwordHash }
      const user = await insertUser(data, db)
      await queueEmailVerification(user.id, now, db)
      return startSession({ user, client, now, db })
    })
  // Hai request đăng ký cùng email lọt qua bước kiểm tra trên: UNIQUE chặn request sau
  return uniqueConflict(create, { email: EMAIL_TAKEN })
}

/**
 * Chuỗi băm của một mật khẩu không ai biết, để kiểm khi email không tồn tại: đăng nhập
 * bằng email lạ cũng tốn một lần argon2 như sai mật khẩu, nên không đo được thời gian
 * phản hồi để dò email nào đã đăng ký. Tạo một lần, lúc cần.
 */
let dummyHash: Promise<string> | undefined
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(32).toString('base64url')))

const invalidCredentials = () =>
  new AppError('INVALID_CREDENTIALS', { detail: 'Email hoặc mật khẩu không đúng.' })

const emailAttemptKey = (email: string) => `login-email:${email.toLowerCase()}`
const pairAttemptKey = (email: string, ip: string | null) =>
  `login:${email.toLowerCase()}:${clientKey(ip)}`

/**
 * Đăng nhập đúng hay đặt lại mật khẩu xong thì bỏ trần theo email và theo cặp email + IP, để người
 * bị khoá vẫn có lối vào. Trần theo IP giữ nguyên.
 */
export async function clearLoginAttempts(email: string, ip: string | null): Promise<void> {
  await clearAttempts(emailAttemptKey(email))
  await clearAttempts(pairAttemptKey(email, ip))
}

/**
 * FR-AUTH-02, 03: sai email hay sai mật khẩu đều cùng một lỗi. Đếm theo cặp email + IP nên kẻ
 * gian không khoá được tài khoản của người khác từ máy mình; trần theo email đặt cao.
 */
export async function login({ input, client, now }: AuthRequest<LoginInput>): Promise<Session> {
  // Một máy thử lần lượt nhiều email không chạm hai trần kia, nên có thêm trần theo IP
  await guardAttempt(`login-ip:${clientKey(client.ip)}`, now, LOGIN_IP_RATE_LIMIT)
  await guardAttempt(pairAttemptKey(input.email, client.ip), now)
  await guardAttempt(emailAttemptKey(input.email), now, LOGIN_EMAIL_RATE_LIMIT)
  const user = await findUserByEmail(input.email)
  const passwordOk = await verifyPassword(
    user?.passwordHash ?? (await getDummyHash()),
    input.password,
  )
  if (user === null || !passwordOk) throw invalidCredentials()
  // Trước khi xoá bộ đếm: dò mã 6 số cũng phải chịu cùng trần với dò mật khẩu
  await assertSecondFactor(user.id, input.code, now)
  await clearLoginAttempts(input.email, client.ip)
  // Đọc lại dưới khoá: mật khẩu vừa được đặt lại thì không mở phiên bằng mật khẩu cũ
  return withUserLock(user.id, async (db) => {
    const current = await findUserById(user.id, db)
    if (current?.passwordHash !== user.passwordHash) throw invalidCredentials()
    return startSession({ user: current, client, now, db })
  })
}
