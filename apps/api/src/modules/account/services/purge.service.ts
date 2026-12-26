import { deleteEmailTokensExpiredBefore } from '../repositories/email-token.repository.ts'
import { deleteRefreshTokensExpiredBefore } from '../repositories/refresh-token.repository.ts'

/** Xoá dữ liệu đăng nhập đã hết tác dụng, để hai bảng này không lớn mãi (INF-34). */
export async function purgeAuthData(now: Date): Promise<{ tokens: number }> {
  const tokens = await deleteRefreshTokensExpiredBefore(now)
  await deleteEmailTokensExpiredBefore(now)
  return { tokens }
}
