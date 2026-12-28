import { randomUUID } from 'node:crypto'
import { config } from '../../../config.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import { hashToken, newRefreshToken, signAccessToken } from '../../../shared/infra/tokens.ts'
import { durationToMs } from '../../../shared/models/duration.ts'
import { DAY_MS } from '../../../shared/models/vietnam-day.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { toPublicUser, type PublicUser } from '../models/user.ts'
import {
  findRefreshToken,
  insertRefreshToken,
  revokeFamily,
  revokeIfActive,
  revokeUserTokens,
  updateReplacedBy,
} from '../repositories/refresh-token.repository.ts'
import type { UserRow } from '../repositories/user.repository.ts'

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

/** Phiên kết thúc chừng này sau lúc đăng nhập, dù có làm mới đều (FR-AUTH-04). */
const SESSION_MAX_MS = 30 * DAY_MS

/** Cấp một refresh token trong `familyId` và một access token đi kèm. */
async function issueSession(
  user: UserRow,
  family: { familyId: string; familyCreatedAt: Date },
  client: ClientInfo,
  now: Date,
  db?: Db,
): Promise<Session & { refreshTokenId: string }> {
  // Mọi phiên đều cấp ở đây, nên tài khoản khoá không vào được bằng đường nào (FR-ADM-14). Đăng
  // nhập chỉ tới đây sau khi đúng mật khẩu, nên người lạ không dò được ai đang bị khoá.
  if (user.lockedAt !== null) {
    throw new AppError('ACCOUNT_LOCKED', {
      detail: 'Tài khoản đang bị khoá. Hãy liên hệ cửa hàng.',
    })
  }
  const refreshToken = newRefreshToken()
  const { familyId, familyCreatedAt } = family
  const refreshExpiresAt = new Date(
    Math.min(
      now.getTime() + durationToMs(config.REFRESH_TOKEN_TTL),
      familyCreatedAt.getTime() + SESSION_MAX_MS,
    ),
  )
  const { id } = await insertRefreshToken(
    {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      familyId,
      familyCreatedAt,
      expiresAt: refreshExpiresAt,
      ...client,
    },
    db,
  )
  const accessToken = await signAccessToken(
    { userId: user.id, role: user.role, sessionId: familyId },
    now,
  )
  return {
    accessToken,
    refreshToken,
    refreshExpiresAt,
    refreshTokenId: id,
    user: toPublicUser(user),
  }
}

/** Mở phiên mới khi đăng ký hoặc đăng nhập: một family refresh token mới (ADR-0007). */
export async function startSession({
  user,
  client,
  now,
  db,
}: {
  user: UserRow
  client: ClientInfo
  now: Date
  db: Db
}): Promise<Session> {
  const { refreshTokenId: _id, ...session } = await issueSession(
    user,
    { familyId: randomUUID(), familyCreatedAt: now },
    client,
    now,
    db,
  )
  return session
}

const unauthenticated = () =>
  new AppError('UNAUTHENTICATED', { detail: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' })

/**
 * Token đã thu hồi mà vẫn được gửi lên nghĩa là nó đã lộ: kẻ gian hoặc chủ thật đang giữ
 * bản mới hơn. Không biết ai là ai nên thu hồi cả family; chỉ phiên đó mất, thiết bị khác
 * không bị đăng xuất (FR-AUTH-04, TC-SEC-04).
 */
async function rejectReuse(familyId: string, now: Date): Promise<never> {
  await revokeFamily(familyId, now)
  throw new AppError('TOKEN_REUSED', {
    detail: 'Phiên đăng nhập không còn hợp lệ. Hãy đăng nhập lại.',
  })
}

/** Xoay vòng (FR-AUTH-04): thu hồi token cũ, cấp token mới cùng family, trong một transaction. */
export async function refreshSession({
  rawToken,
  client,
  now,
}: {
  rawToken: string | undefined
  client: ClientInfo
  now: Date
}): Promise<Session> {
  const stored = rawToken === undefined ? null : await findRefreshToken(hashToken(rawToken))
  if (stored === null) throw unauthenticated()
  if (stored.revokedAt !== null) return rejectReuse(stored.familyId, now)
  if (stored.expiresAt <= now) throw unauthenticated()
  if (stored.familyCreatedAt.getTime() + SESSION_MAX_MS <= now.getTime()) throw unauthenticated()

  const rotated = await withUserLock(stored.user.id, async (tx) => {
    // Request khác vừa xoay chính token này: coi như dùng lại
    if (!(await revokeIfActive({ id: stored.id }, now, tx))) return null
    const next = await issueSession(stored.user, stored, client, now, tx)
    await updateReplacedBy(stored.id, next.refreshTokenId, tx)
    return next
  })
  if (rotated === null) return rejectReuse(stored.familyId, now)
  const { refreshTokenId: _id, ...session } = rotated
  return session
}

/**
 * Đăng xuất (FR-AUTH-05): thu hồi cả phiên của token đang dùng, trong khoá user để token đang
 * xoay dở không sống sót. Không có token thì thôi.
 */
export async function endSession(rawToken: string | undefined, now: Date): Promise<void> {
  if (rawToken === undefined) return
  const stored = await findRefreshToken(hashToken(rawToken))
  if (stored === null) return
  const { familyId, user } = stored
  await withUserLock(user.id, (tx) => revokeUserTokens({ userId: user.id, familyId }, now, tx))
}
