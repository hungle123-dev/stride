import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as dropService from '../services/drop-admin.service.ts'
import { createDropSchema, dropIdSchema, updateDropSchema } from './drop-admin.schema.ts'

export const getAdminDrops: RequestHandler = async (_req, res) => {
  res.json({ data: await dropService.listDrops() })
}

export const postAdminDrop: RequestHandler = async (req, res) => {
  const input = parseInput(createDropSchema, req.body)
  res.status(201).json(await dropService.createDrop(input, authOf(req).userId, new Date()))
}

export const patchAdminDrop: RequestHandler = async (req, res) => {
  const { id } = parseInput(dropIdSchema, req.params)
  const input = parseInput(updateDropSchema, req.body)
  const by = { actorId: authOf(req).userId, now: new Date() }
  res.json(await dropService.updateDrop(id, input, by))
}

export const deleteAdminDrop: RequestHandler = async (req, res) => {
  const { id } = parseInput(dropIdSchema, req.params)
  await dropService.deleteDrop(id, authOf(req).userId, new Date())
  res.status(204).end()
}
