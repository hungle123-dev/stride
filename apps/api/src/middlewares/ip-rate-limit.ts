import type { RequestHandler } from 'express'
import { retryAfterSeconds, type RateLimitRule } from '../models/rate-limit.ts'
import { AppError } from '../utils/app-error.ts'

interface Window {
  start: number
  hits: number
}

/** Số IP tối đa giữ trong bộ nhớ trước khi dọn các cửa sổ đã hết. */
const PRUNE_AT = 10_000

/**
 * Giới hạn chung theo IP (06-security mục 2, chống spam API). Đếm trong bộ nhớ vì ghi
 * database ở mọi request thì quá đắt; đúng khi chạy một instance. Chạy nhiều instance thì
 * mỗi instance đếm riêng, nên giới hạn thật là `max` × số instance.
 */
export function ipRateLimit(
  rule: RateLimitRule,
  clock: () => Date = () => new Date(),
): RequestHandler {
  const windows = new Map<string, Window>()
  return (req, _res, next) => {
    const now = clock()
    const ip = req.ip ?? 'unknown'
    let window = windows.get(ip)
    if (window === undefined || now.getTime() - window.start >= rule.windowMs) {
      if (windows.size >= PRUNE_AT) prune(windows, now.getTime(), rule.windowMs)
      window = { start: now.getTime(), hits: 0 }
      windows.set(ip, window)
    }
    window.hits += 1
    if (window.hits > rule.max) {
      const retryAfter = retryAfterSeconds(new Date(window.start), rule.windowMs, now)
      throw new AppError('TOO_MANY_REQUESTS', 429, {
        detail: 'Bạn gửi quá nhiều yêu cầu, hãy thử lại sau ít phút',
        headers: { 'Retry-After': String(retryAfter) },
      })
    }
    next()
  }
}

function prune(windows: Map<string, Window>, now: number, windowMs: number): void {
  for (const [ip, window] of windows) {
    if (now - window.start >= windowMs) windows.delete(ip)
  }
}
