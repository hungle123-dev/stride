import type { Request, RequestHandler, Response } from 'express'
import { login, register, type ClientInfo, type Session } from '../services/auth.service.ts'
import { setRefreshCookie } from '../utils/refresh-cookie.ts'
import { parseInput } from '../utils/validate.ts'
import { loginSchema, registerSchema } from '../validators/auth.schema.ts'

const clientInfo = (req: Request): ClientInfo => ({
  userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
  ip: req.ip ?? null,
})

/** Refresh token chỉ đi trong cookie httpOnly, không bao giờ nằm trong body. */
function sendSession(res: Response, session: Session): void {
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt)
  res.json({ accessToken: session.accessToken, user: session.user })
}

export const postRegister: RequestHandler = async (req, res) => {
  const input = parseInput(registerSchema, req.body)
  sendSession(res.status(201), await register(input, clientInfo(req)))
}

export const postLogin: RequestHandler = async (req, res) => {
  const input = parseInput(loginSchema, req.body)
  sendSession(res, await login(input, clientInfo(req)))
}
