import { tooManyRequests } from '../infra/app-error.ts'
import { rateCounter } from '../infra/rate-counter.ts'
import { RATE_LIMITS, retryAfterSeconds, type RateLimitedAction } from '../models/rate-limit.ts'

const keyOf = (action: RateLimitedAction, subject: string) =>
  `${RATE_LIMITS[action].prefix}:${subject}`

/**
 * NFR-05: đếm mọi lần thử `action` của `subject` (tài khoản, email hay máy khách), kể cả lần đúng,
 * và đếm trước khi làm việc tốn kém, để các request đồng thời không lọt qua. Trả số giây phải chờ;
 * null là còn được.
 */
export async function countAttempt(
  action: RateLimitedAction,
  subject: string,
  now: Date,
): Promise<number | null> {
  const { max, windowMs } = RATE_LIMITS[action]
  const { hits, windowStart } = await rateCounter.hit(keyOf(action, subject), windowMs, now)
  return hits <= max ? null : retryAfterSeconds(windowStart, windowMs, now)
}

/** Như `countAttempt` nhưng quá giới hạn thì ném 429. */
export async function guardAttempt(
  action: RateLimitedAction,
  subject: string,
  now: Date,
): Promise<void> {
  const retryAfter = await countAttempt(action, subject, now)
  if (retryAfter !== null)
    throw tooManyRequests(retryAfter, 'Bạn đã thử quá nhiều lần. Hãy thử lại sau ít phút.')
}

/** Trả lại một lượt, khi lần thử hoá ra không phải dò. */
export function releaseAttempt(action: RateLimitedAction, subject: string): Promise<void> {
  return rateCounter.release(keyOf(action, subject))
}

export function clearAttempts(action: RateLimitedAction, subject: string): Promise<void> {
  return rateCounter.clear(keyOf(action, subject))
}
