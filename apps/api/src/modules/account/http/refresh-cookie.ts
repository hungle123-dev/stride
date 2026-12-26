import type { CookieOptions, Request, Response } from 'express'

/** Cookie refresh token (06-security mục 3). Chỉ gửi kèm request tới /api/v1/auth. */
const REFRESH_COOKIE = 'stride_rt'

const OPTIONS: CookieOptions = {
  httpOnly: true,
  // Trình duyệt coi http://localhost là ngữ cảnh an toàn, nên Secure vẫn chạy khi dev
  secure: true,
  sameSite: 'strict',
  path: '/api/v1/auth',
}

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE, token, { ...OPTIONS, expires: expiresAt })
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, OPTIONS)
}

/**
 * Đọc cookie từ header; tự viết vì chỉ cần một cookie, không đáng thêm cookie-parser. Có hai
 * cookie cùng tên thì một cái do tên miền con khác cài vào, không biết cái nào thật: bỏ cả hai.
 */
export function readRefreshCookie(req: Request): string | undefined {
  const prefix = `${REFRESH_COOKIE}=`
  const pairs = (req.get('cookie') ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(prefix))
  if (pairs.length !== 1) return undefined
  const value = pairs[0]?.slice(prefix.length)
  return value === undefined || value === '' ? undefined : value
}
