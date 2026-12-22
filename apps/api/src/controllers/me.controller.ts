import type { RequestHandler } from 'express'
import { authOf } from '../middlewares/authenticate.ts'
import { getCurrentUser } from '../services/user.service.ts'

export const getMe: RequestHandler = async (req, res) => {
  res.json(await getCurrentUser(authOf(req).userId))
}
