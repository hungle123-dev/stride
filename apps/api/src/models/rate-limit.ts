/** Giới hạn theo cửa sổ cố định: tối đa `max` lần trong `windowMs` kể từ lần đầu của cửa sổ. */
export interface RateLimitRule {
  max: number
  windowMs: number
}

/** NFR-05: quá 5 lần đăng nhập trong 15 phút từ cùng email và IP. */
export const LOGIN_RATE_LIMIT: RateLimitRule = { max: 5, windowMs: 15 * 60_000 }

/** Số giây phải chờ cho tới hết cửa sổ, cho header `Retry-After`; ít nhất 1. */
export function retryAfterSeconds(windowStart: Date, windowMs: number, now: Date): number {
  return Math.max(1, Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000))
}
