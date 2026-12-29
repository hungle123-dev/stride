import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as twoFactorService from '../services/two-factor.service.ts'
import {
  confirmTwoFactorSchema,
  removeTwoFactorSchema,
  setupTwoFactorSchema,
} from './two-factor.schema.ts'

export const getTwoFactor: RequestHandler = async (req, res) => {
  res.json(await twoFactorService.getTwoFactorStatus(authOf(req).userId))
}

export const postTwoFactor: RequestHandler = async (req, res) => {
  const { currentPassword } = parseInput(setupTwoFactorSchema, req.body)
  const { userId } = authOf(req)
  res.json(await twoFactorService.setupTwoFactor(userId, currentPassword, new Date()))
}

export const postTwoFactorConfirmation: RequestHandler = async (req, res) => {
  const { code } = parseInput(confirmTwoFactorSchema, req.body)
  res.json(await twoFactorService.confirmTwoFactor(authOf(req).userId, code, new Date()))
}

export const postTwoFactorRemoval: RequestHandler = async (req, res) => {
  const input = parseInput(removeTwoFactorSchema, req.body)
  await twoFactorService.removeTwoFactor(authOf(req).userId, input, new Date())
  res.status(204).end()
}
