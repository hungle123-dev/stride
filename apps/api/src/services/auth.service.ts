import { randomBytes, randomUUID } from 'node:crypto'
import { config } from '../config.ts'
import { durationToMs } from '../models/duration.ts'
import { insertRefreshToken } from '../repositories/refresh-token.repository.ts'
import { findUserByEmail, insertUser, type UserRow } from '../repositories/user.repository.ts'
import { AppError } from '../utils/app-error.ts'
import { hashPassword, verifyPassword } from '../utils/password.ts'
import { hashToken, newRefreshToken, signAccessToken, type Role } from '../utils/tokens.ts'
import type { LoginInput, RegisterInput } from '../validators/auth.schema.ts'

export interface PublicUser {
  id: string
  email: string
  fullName: string
  role: Role
}

export interface Session {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: Date
  user: PublicUser
}

/** Thông tin thiết bị lưu cùng refresh token, để sau này khách xem các phiên đăng nhập. */
export interface ClientInfo {
  userAgent: string | null
  ip: string | null
}

const toPublicUser = ({ id, email, fullName, role }: UserRow): PublicUser => ({
  id,
  email,
  fullName,
  role,
})

/** Mở phiên mới: một family refresh token mới (ADR-0007) và một access token. */
export async function startSession(user: UserRow, client: ClientInfo, now: Date): Promise<Session> {
  const refreshToken = newRefreshToken()
  const refreshExpiresAt = new Date(now.getTime() + durationToMs(config.REFRESH_TOKEN_TTL))
  await insertRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    familyId: randomUUID(),
    expiresAt: refreshExpiresAt,
    ...client,
  })
  const accessToken = await signAccessToken({ userId: user.id, role: user.role }, now)
  return { accessToken, refreshToken, refreshExpiresAt, user: toPublicUser(user) }
}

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

/** FR-AUTH-02, 03: sai email hay sai mật khẩu đều cùng một lỗi. */
export async function login(
  input: LoginInput,
  client: ClientInfo,
  now: Date = new Date(),
): Promise<Session> {
  const user = await findUserByEmail(input.email)
  const passwordOk = await verifyPassword(
    user?.passwordHash ?? (await getDummyHash()),
    input.password,
  )
  if (user === null || !passwordOk) {
    throw new AppError('INVALID_CREDENTIALS', 401, { detail: 'Email hoặc mật khẩu không đúng' })
  }
  return startSession(user, client, now)
}
