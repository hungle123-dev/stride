import { createHash, createHmac, randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import { config } from '../../config.ts'
import { durationToMs } from '../models/duration.ts'
import { isRole, type Role } from '../models/role.ts'

export interface AccessClaims {
  userId: string
  role: Role
  /** Family của refresh token đi cùng, để biết phiên nào là phiên đang dùng (FR-AUTH-10). */
  sessionId?: string
}

const ALGORITHM = 'HS256'

/**
 * Khoá ký access token (INF-21): ký bằng khoá hiện tại, nhận cả khoá cũ trong lúc xoay vòng.
 * `kid` là 8 ký tự đầu SHA-256 của khoá, nên không cần cấu hình thêm mã khoá và không lộ khoá.
 */
export interface Keyring {
  currentKid: string
  keyFor: (kid: string | undefined) => Uint8Array | undefined
}

export function makeKeyring(current: string, previous?: string): Keyring {
  const entry = (secret: string) =>
    [
      createHash('sha256').update(secret).digest('hex').slice(0, 8),
      new TextEncoder().encode(secret),
    ] as const
  const keys = new Map([entry(current), ...(previous === undefined ? [] : [entry(previous)])])
  const currentKid = entry(current)[0]
  // Token ký trước INF-21 không có `kid`: chỉ có thể là khoá hiện tại lúc đó
  return { currentKid, keyFor: (kid) => keys.get(kid ?? currentKid) }
}

const KEYRING = makeKeyring(config.JWT_SECRET, config.JWT_SECRET_PREVIOUS)

/** Access token JWT HS256, hạn ACCESS_TOKEN_TTL (FR-AUTH-02). Chỉ chứa `sub`, `role` và `sid`. */
export async function signAccessToken(
  claims: AccessClaims,
  now: Date,
  keyring: Keyring = KEYRING,
): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000)
  return new SignJWT({ role: claims.role, sid: claims.sessionId })
    .setProtectedHeader({ alg: ALGORITHM, kid: keyring.currentKid })
    .setSubject(claims.userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + durationToMs(config.ACCESS_TOKEN_TTL) / 1000)
    .sign(keyring.keyFor(keyring.currentKid)!)
}

/** Access token sai chữ ký, sai thuật toán, hết hạn hoặc thiếu trường. */
export class InvalidTokenError extends Error {
  override name = 'InvalidTokenError'
}

/**
 * Kiểm tra chữ ký và hạn; không hợp lệ thì ném `InvalidTokenError`. Chỉ nhận HS256, để token
 * giả mạo với `alg: none` hay thuật toán khác bị từ chối.
 */
export async function verifyAccessToken(
  token: string,
  now: Date,
  keyring: Keyring = KEYRING,
): Promise<AccessClaims> {
  let payload: Awaited<ReturnType<typeof jwtVerify>>['payload']
  // `kid` lạ (khoá đã bỏ, hay token giả) thì không có khoá nào để thử
  const key = ({ kid }: { kid?: string | undefined }) => {
    const found = keyring.keyFor(kid)
    if (found === undefined) throw new InvalidTokenError('Unknown signing key')
    return found
  }
  try {
    ;({ payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM], currentDate: now }))
  } catch (error) {
    throw new InvalidTokenError('Access token is invalid', { cause: error })
  }
  const role = payload['role']
  if (typeof payload.sub !== 'string' || !isRole(role)) {
    throw new InvalidTokenError('Access token has no valid subject or role')
  }
  const sid = payload['sid']
  return { userId: payload.sub, role, ...(typeof sid === 'string' && { sessionId: sid }) }
}

/** Refresh token: 256 bit ngẫu nhiên (06-security mục 3). */
export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url')
}

/**
 * Token của link trong email: suy ra từ id và khoá bí mật, nên gửi lại cùng yêu cầu vẫn ra đúng
 * link đó; thư đã tới không chết link khi job bị thử lại. Chỉ có database thì không suy ra được.
 */
export function emailLinkToken(tokenId: string): string {
  return createHmac('sha256', config.JWT_SECRET).update(`email-link:${tokenId}`).digest('base64url')
}

/** Database chỉ lưu SHA-256 của refresh token, để lộ bảng cũng không dùng được token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
