import type { CookieOptions, Response } from 'express'

/** Cookie refresh token (06-security mục 3). Chỉ gửi kèm request tới /api/v1/auth. */
export const REFRESH_COOKIE = 'stride_rt'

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
