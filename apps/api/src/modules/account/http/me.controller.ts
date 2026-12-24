import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as userService from '../services/user.service.ts'
import { updateMeSchema } from './auth.schema.ts'

export const getMe: RequestHandler = async (req, res) => {
  res.json(await userService.getCurrentUser(authOf(req).userId))
}

export const patchMe: RequestHandler = async (req, res) => {
  const { fullName } = parseInput(updateMeSchema, req.body)
  res.json(await userService.renameCurrentUser(authOf(req).userId, fullName))
}
