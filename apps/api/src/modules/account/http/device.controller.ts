import type { RequestHandler } from 'express'
import { z } from 'zod'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import * as deviceService from '../services/device.service.ts'

const paramsSchema = z.strictObject({ id: z.uuid() })

export const getSessions: RequestHandler = async (req, res) => {
  const { userId, sessionId } = authOf(req)
  res.json({ data: await deviceService.listDevices(userId, sessionId, new Date()) })
}

export const deleteSession: RequestHandler = async (req, res) => {
  const { id } = parseInput(paramsSchema, req.params)
  await deviceService.signOutDevice(authOf(req).userId, id, new Date())
  res.status(204).end()
}

export const deleteOtherSessions: RequestHandler = async (req, res) => {
  const { userId, sessionId } = authOf(req)
  // Token phát trước khi có `sid`: không biết phiên nào đang dùng. 401 để web lấy token mới
  if (sessionId === undefined) throw new AppError('UNAUTHENTICATED')
  await deviceService.signOutOtherDevices(userId, sessionId, new Date())
  res.status(204).end()
}
