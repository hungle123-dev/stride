import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as userAdminService from '../services/user-admin.service.ts'
import {
  adminUserListQuerySchema,
  adminUserPatchSchema,
  userIdParamsSchema,
} from './user-admin.schema.ts'

export const getAdminUsers: RequestHandler = async (req, res) => {
  res.json(await userAdminService.listUsers(parseInput(adminUserListQuerySchema, req.query)))
}

export const patchAdminUser: RequestHandler = async (req, res) => {
  const { id } = parseInput(userIdParamsSchema, req.params)
  const patch = parseInput(adminUserPatchSchema, req.body)
  const change = { id, patch, actorId: authOf(req).userId, now: new Date() }
  res.json(await userAdminService.changeUser(change))
}
