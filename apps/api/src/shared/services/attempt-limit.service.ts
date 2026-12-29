import { AppError } from '../infra/app-error.ts'
import { rateCounter } from '../infra/rate-counter.ts'
import { LOGIN_RATE_LIMIT, retryAfterSeconds, type RateLimitRule } from '../models/rate-limit.ts'

/**
 * NFR-05: đếm mọi lần thử theo `key`, kể cả lần đúng, và đếm trước khi làm việc tốn kém, để các
 * request đồng thời không lọt qua. Trả số giây phải chờ; null là còn được.
 */
export async function countAttempt(
  key: string,
  now: Date,
  rule: RateLimitRule = LOGIN_RATE_LIMIT,
): Promise<number | null> {
  const { hits, windowStart } = await rateCounter.hit(key, rule.windowMs, now)
  if (hits <= rule.max) return null
  return retryAfterSeconds(windowStart, rule.windowMs, now)
}

/** Như `countAttempt` nhưng quá giới hạn thì ném 429. */
export async function guardAttempt(key: string, now: Date, rule?: RateLimitRule): Promise<void> {
  const retryAfter = await countAttempt(key, now, rule)
  if (retryAfter === null) return
  throw new AppError('TOO_MANY_REQUESTS', {
    detail: 'Bạn đã thử quá nhiều lần. Hãy thử lại sau ít phút.',
    headers: { 'Retry-After': String(retryAfter) },
  })
}

/** Trả lại một lượt, khi lần thử hoá ra không phải dò. */
export function releaseAttempt(key: string): Promise<void> {
  return rateCounter.release(key)
}

export function clearAttempts(key: string): Promise<void> {
  return rateCounter.clear(key)
}
