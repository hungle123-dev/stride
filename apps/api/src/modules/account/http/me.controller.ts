import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as verificationService from '../services/email-verification.service.ts'
import * as passwordService from '../services/password.service.ts'
import * as userService from '../services/user.service.ts'
import { changePasswordSchema, updateMeSchema } from './auth.schema.ts'
import { clientInfo, sendSession } from './session-response.ts'

export const getMe: RequestHandler = async (req, res) => {
  res.json(await userService.getCurrentUser(authOf(req).userId))
}

export const patchMe: RequestHandler = async (req, res) => {
  const { fullName } = parseInput(updateMeSchema, req.body)
  res.json(await userService.renameCurrentUser(authOf(req).userId, fullName))
}

export const postPassword: RequestHandler = async (req, res) => {
  const input = parseInput(changePasswordSchema, req.body)
  const { userId } = authOf(req)
  const request = { userId, input, client: clientInfo(req), now: new Date() }
  sendSession(res, await passwordService.changePassword(request))
}

export const postEmailVerification: RequestHandler = async (req, res) => {
  await verificationService.resendEmailVerification(authOf(req).userId, new Date())
  res.status(202).end()
}
