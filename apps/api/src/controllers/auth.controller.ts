import type { Request, RequestHandler } from 'express'
import { register, type ClientInfo } from '../services/auth.service.ts'
import { setRefreshCookie } from '../utils/refresh-cookie.ts'
import { parseInput } from '../utils/validate.ts'
import { registerSchema } from '../validators/auth.schema.ts'

const clientInfo = (req: Request): ClientInfo => ({
  userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
  ip: req.ip ?? null,
})

export const postRegister: RequestHandler = async (req, res) => {
  const input = parseInput(registerSchema, req.body)
  const session = await register(input, clientInfo(req))
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt)
  res.status(201).json({ accessToken: session.accessToken, user: session.user })
}
