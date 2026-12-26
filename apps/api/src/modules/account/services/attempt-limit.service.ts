import { AppError } from '../../../shared/infra/app-error.ts'
import { LOGIN_RATE_LIMIT, retryAfterSeconds } from '../../../shared/models/rate-limit.ts'
import { incrementHits } from '../repositories/rate-limit.repository.ts'

/**
 * NFR-05: đếm mọi lần thử theo `key`, kể cả lần đúng, và đếm trước khi làm việc tốn kém, để các
 * request đồng thời không lọt qua. Trả số giây phải chờ; null là còn được.
 */
export async function countAttempt(key: string, now: Date): Promise<number | null> {
  const { hits, windowStart } = await incrementHits(key, LOGIN_RATE_LIMIT.windowMs, now)
  if (hits <= LOGIN_RATE_LIMIT.max) return null
  return retryAfterSeconds(windowStart, LOGIN_RATE_LIMIT.windowMs, now)
}

/**
 * Như `countAttempt` nhưng quá giới hạn thì ném 429. Đăng nhập dùng cặp email + IP nên kẻ gian
 * không khoá được tài khoản của người khác từ máy mình.
 */
export async function guardPasswordAttempt(key: string, now: Date): Promise<void> {
  const retryAfter = await countAttempt(key, now)
  if (retryAfter === null) return
  throw new AppError('TOO_MANY_REQUESTS', {
    detail: 'Bạn đã thử quá nhiều lần. Hãy thử lại sau ít phút.',
    headers: { 'Retry-After': String(retryAfter) },
  })
}
