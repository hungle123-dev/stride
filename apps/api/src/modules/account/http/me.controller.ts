import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import * as userService from '../services/user.service.ts'

export const getMe: RequestHandler = async (req, res) => {
  res.json(await userService.getCurrentUser(authOf(req).userId))
}
