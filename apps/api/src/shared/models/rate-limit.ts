/** Giới hạn theo cửa sổ cố định: tối đa `max` lần trong `windowMs` kể từ lần đầu của cửa sổ. */
export interface RateLimitRule {
  max: number
  windowMs: number
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** Luật của một hành động; `prefix` đứng đầu khoá đếm nên không được trùng nhau. */
interface RateLimitPolicy extends RateLimitRule {
  prefix: string
}

/**
 * Mọi giới hạn theo hành động (06-security mục 2), mỗi hành động một dòng. Giới hạn chung theo IP
 * nằm ở `ip-rate-limit.ts` vì con số lấy từ cấu hình.
 */
export const RATE_LIMITS = {
  /** NFR-05: theo cặp email và IP, chặn dò mật khẩu từ một máy */
  login: { prefix: 'login', max: 5, windowMs: 15 * MINUTE },
  /** Theo IP với mọi email, đăng nhập đúng cũng tính */
  loginIp: { prefix: 'login-ip', max: 100, windowMs: 15 * MINUTE },
  /** Theo email từ mọi IP, chặn dò bằng nhiều máy */
  loginEmail: { prefix: 'login-email', max: 100, windowMs: HOUR },
  /** Theo IP */
  register: { prefix: 'register', max: 20, windowMs: HOUR },
  /** Theo tài khoản: mọi chỗ hỏi lại mật khẩu hiện tại (đổi mật khẩu, đổi email, xoá tài khoản) */
  currentPassword: { prefix: 'password', max: 5, windowMs: 15 * MINUTE },
  /** Theo tài khoản: cài, bật và tắt xác thực hai lớp */
  twoFactor: { prefix: 'two-factor', max: 5, windowMs: 15 * MINUTE },
  /** Theo tài khoản: gửi lại link xác minh */
  verifyEmail: { prefix: 'verify', max: 5, windowMs: 15 * MINUTE },
  /** Theo email, hai trần: bấm dồn, và dội thư vào hộp của người khác cả ngày */
  forgotPassword: { prefix: 'forgot', max: 5, windowMs: 15 * MINUTE },
  forgotPasswordDaily: { prefix: 'forgot-day', max: 10, windowMs: 24 * HOUR },
  /** Theo tài khoản, chặn dò mã giảm giá; mã đúng thì trả lại lượt */
  promoLookup: { prefix: 'promo', max: 30, windowMs: 15 * MINUTE },
  /** Theo tài khoản: mỗi lần mở lại trang thanh toán thêm một giao dịch phải đối soát */
  retryPayment: { prefix: 'pay', max: 5, windowMs: 15 * MINUTE },
  /** Theo tài khoản: bấm mua ở đợt mở bán */
  buyDrop: { prefix: 'drop', max: 10, windowMs: MINUTE },
} as const satisfies Record<string, RateLimitPolicy>

export type RateLimitedAction = keyof typeof RATE_LIMITS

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
