import type { Request, Response } from 'express'
import type { ClientInfo, Session } from '../services/session.service.ts'
import { setRefreshCookie } from './refresh-cookie.ts'

export const clientInfo = (req: Request): ClientInfo => ({
  userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
  ip: req.ip ?? null,
})

/** Refresh token chỉ đi trong cookie httpOnly, không bao giờ nằm trong body. */
export function sendSession(res: Response, session: Session): void {
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt)
  res.json({ accessToken: session.accessToken, user: session.user })
}
