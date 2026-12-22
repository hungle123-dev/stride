import { createHash, randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import { config } from '../config.ts'
import { durationToMs } from '../models/duration.ts'

export type Role = 'CUSTOMER' | 'ADMIN'

export interface AccessClaims {
  userId: string
  role: Role
}

const SECRET = new TextEncoder().encode(config.JWT_SECRET)
const ALGORITHM = 'HS256'

/** Access token JWT HS256, hạn ACCESS_TOKEN_TTL (FR-AUTH-02). Chỉ chứa `sub` và `role`. */
export async function signAccessToken(claims: AccessClaims, now: Date): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000)
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(claims.userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + durationToMs(config.ACCESS_TOKEN_TTL) / 1000)
    .sign(SECRET)
}

/**
 * Kiểm tra chữ ký và hạn; null nếu không hợp lệ. Chỉ nhận HS256, để token giả mạo
 * với `alg: none` hay thuật toán khác bị từ chối.
 */
export async function verifyAccessToken(token: string, now: Date): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET, {
      algorithms: [ALGORITHM],
      currentDate: now,
    })
    const role = payload['role']
    if (typeof payload.sub !== 'string' || (role !== 'CUSTOMER' && role !== 'ADMIN')) return null
    return { userId: payload.sub, role }
  } catch {
    return null
  }
}

/** Refresh token: 256 bit ngẫu nhiên (06-security mục 3). */
export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url')
}

/** Database chỉ lưu SHA-256 của refresh token, để lộ bảng cũng không dùng được token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
