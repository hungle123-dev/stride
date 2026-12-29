import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import * as authService from '../services/auth.service.ts'
import * as verificationService from '../services/email-verification.service.ts'
import * as resetService from '../services/password-reset.service.ts'
import * as sessionService from '../services/session.service.ts'
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './auth.schema.ts'
import { clearRefreshCookie, readRefreshCookie } from './refresh-cookie.ts'
import { clientInfo, sendSession } from './session-response.ts'

export const postRegister: RequestHandler = async (req, res) => {
  const input = parseInput(registerSchema, req.body)
  sendSession(
    res.status(201),
    await authService.register({ input, client: clientInfo(req), now: new Date() }),
  )
}

export const postLogin: RequestHandler = async (req, res) => {
  const input = parseInput(loginSchema, req.body)
  sendSession(res, await authService.login({ input, client: clientInfo(req), now: new Date() }))
}

export const postForgotPassword: RequestHandler = async (req, res) => {
  const { email } = parseInput(forgotPasswordSchema, req.body)
  await resetService.requestPasswordReset(email, new Date())
  res.status(202).end()
}

export const postResetPassword: RequestHandler = async (req, res) => {
  const input = parseInput(resetPasswordSchema, req.body)
  await resetService.resetPassword(input, { ip: clientInfo(req).ip, now: new Date() })
  res.status(204).end()
}

export const postVerifyEmail: RequestHandler = async (req, res) => {
  const { token } = parseInput(verifyEmailSchema, req.body)
  await verificationService.verifyEmail(token, new Date())
  res.status(204).end()
}

export const postRefresh: RequestHandler = async (req, res) => {
  try {
    sendSession(
      res,
      await sessionService.refreshSession({
        rawToken: readRefreshCookie(req),
        client: clientInfo(req),
        now: new Date(),
      }),
    )
  } catch (error) {
    // Cookie không còn dùng được thì xoá luôn; lỗi 500 thì giữ để khách thử lại sau
    if (error instanceof AppError && error.status === 401) clearRefreshCookie(res)
    throw error
  }
}

export const postLogout: RequestHandler = async (req, res) => {
  await sessionService.endSession(readRefreshCookie(req), new Date())
  clearRefreshCookie(res)
  res.status(204).end()
}
