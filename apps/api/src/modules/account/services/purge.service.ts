import { LOGIN_RATE_LIMIT } from '../../../shared/models/rate-limit.ts'
import { deletePasswordResetsExpiredBefore } from '../repositories/password-reset.repository.ts'
import { deleteRateLimitsStartedBefore } from '../repositories/rate-limit.repository.ts'
import { deleteRefreshTokensExpiredBefore } from '../repositories/refresh-token.repository.ts'

/** Xoá dữ liệu đăng nhập đã hết tác dụng, để hai bảng này không lớn mãi (INF-34). */
export async function purgeAuthData(now: Date): Promise<{ tokens: number; rateLimits: number }> {
  const windowFloor = new Date(now.getTime() - LOGIN_RATE_LIMIT.windowMs)
  const [tokens, rateLimits] = await Promise.all([
    deleteRefreshTokensExpiredBefore(now),
    deleteRateLimitsStartedBefore(windowFloor),
  ])
  await deletePasswordResetsExpiredBefore(now)
  return { tokens, rateLimits }
}
