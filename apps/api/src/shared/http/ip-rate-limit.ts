import type { RequestHandler } from 'express'
import { AppError } from '../infra/app-error.ts'
import { rateCounter } from '../infra/rate-counter.ts'
import { clientKey, retryAfterSeconds, type RateLimitRule } from '../models/rate-limit.ts'

/** Giới hạn chung theo IP (06-security mục 2, chống spam API). */
export function ipRateLimit(
  rule: RateLimitRule,
  clock: () => Date = () => new Date(),
): RequestHandler {
  return async (req, _res, next) => {
    const now = clock()
    const key = `ip:${clientKey(req.ip)}`
    const { hits, windowStart } = await rateCounter.hit(key, rule.windowMs, now)
    if (hits > rule.max) {
      const retryAfter = retryAfterSeconds(windowStart, rule.windowMs, now)
      throw new AppError('TOO_MANY_REQUESTS', {
        detail: 'Bạn gửi quá nhiều yêu cầu. Hãy thử lại sau ít phút.',
        headers: { 'Retry-After': String(retryAfter) },
      })
    }
    next()
  }
}
