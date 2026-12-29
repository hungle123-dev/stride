/** Giới hạn theo cửa sổ cố định: tối đa `max` lần trong `windowMs` kể từ lần đầu của cửa sổ. */
export interface RateLimitRule {
  max: number
  windowMs: number
}

/** NFR-05: quá 5 lần đăng nhập trong 15 phút từ cùng email và IP. */
export const LOGIN_RATE_LIMIT: RateLimitRule = { max: 5, windowMs: 15 * 60_000 }

/** Trần cho một IP với mọi email, đăng nhập đúng cũng tính. */
export const LOGIN_IP_RATE_LIMIT: RateLimitRule = { max: 100, windowMs: 15 * 60_000 }

/** Trần cho một email từ mọi IP, chặn dò mật khẩu bằng nhiều máy. */
export const LOGIN_EMAIL_RATE_LIMIT: RateLimitRule = { max: 100, windowMs: 60 * 60_000 }
export const REGISTER_RATE_LIMIT: RateLimitRule = { max: 20, windowMs: 60 * 60_000 }
/** Số lần một khách được tra mã giảm giá, chặn dò mã. */
export const PROMO_RATE_LIMIT: RateLimitRule = { max: 30, windowMs: 15 * 60_000 }

/** Số lần một khách được mở lại trang thanh toán; mỗi lần thêm một giao dịch phải đối soát. */
export const PAY_RATE_LIMIT: RateLimitRule = { max: 5, windowMs: 15 * 60_000 }

/** Số lần một tài khoản được bấm mua ở đợt mở bán, chặn bấm dồn. */
export const DROP_RATE_LIMIT: RateLimitRule = { max: 10, windowMs: 60_000 }

/**
 * Khoá đếm của một máy khách. IPv6 gộp theo /64: một thuê bao được cả dải, đổi địa chỉ trong dải
 * không tính là máy khác.
 */
export function clientKey(ip: string | null | undefined): string {
  if (!ip) return 'unknown'
  const address = ip.replace(/^::ffff:/i, '')
  if (!address.includes(':')) return address
  const [head = '', tail] = address.split('::')
  const groups = head === '' ? [] : head.split(':')
  if (tail !== undefined) {
    const rest = tail === '' ? [] : tail.split(':')
    groups.push(...Array<string>(8 - groups.length - rest.length).fill('0'), ...rest)
  }
  const network = groups.slice(0, 4).map((group) => Number.parseInt(group, 16).toString(16))
  return `${network.join(':')}::/64`
}

/** Số giây phải chờ cho tới hết cửa sổ, cho header `Retry-After`; ít nhất 1. */
export function retryAfterSeconds(windowStart: Date, windowMs: number, now: Date): number {
  return Math.max(1, Math.ceil((windowStart.getTime() + windowMs - now.getTime()) / 1000))
}
