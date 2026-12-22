import type { Request, RequestHandler, Response } from 'express'
import { login, register } from '../services/auth.service.ts'
import {
  endSession,
  refreshSession,
  type ClientInfo,
  type Session,
} from '../services/session.service.ts'
import { AppError } from '../utils/app-error.ts'
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../utils/refresh-cookie.ts'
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

export const postRefresh: RequestHandler = async (req, res) => {
  try {
    sendSession(res, await refreshSession(readRefreshCookie(req), clientInfo(req)))
  } catch (error) {
    // Cookie không còn dùng được thì xoá luôn; lỗi 500 thì giữ để khách thử lại sau
    if (error instanceof AppError && error.status === 401) clearRefreshCookie(res)
    throw error
  }
}

export const postLogout: RequestHandler = async (req, res) => {
  await endSession(readRefreshCookie(req))
  clearRefreshCookie(res)
  res.status(204).end()
}
