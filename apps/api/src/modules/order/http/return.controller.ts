import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { parseInput } from '../../../shared/http/validate.ts'
import * as returnAdminService from '../services/return-admin.service.ts'
import * as returnService from '../services/return.service.ts'
import { orderCodeParamsSchema } from './order.schema.ts'
import {
  returnIdSchema,
  returnListQuerySchema,
  returnRequestSchema,
  returnTransitionSchema,
} from './return.schema.ts'

export const getOrderReturns: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  res.json(await returnService.getOrderReturns(authOf(req).userId, code, new Date()))
}

export const postOrderReturn: RequestHandler = async (req, res) => {
  const { code } = parseInput(orderCodeParamsSchema, req.params)
  const input = parseInput(returnRequestSchema, req.body)
  const request = { userId: authOf(req).userId, code, input, now: new Date() }
  res.status(201).json(await returnService.requestReturn(request))
}

export const getAdminReturns: RequestHandler = async (req, res) => {
  const query = parseInput(returnListQuerySchema, req.query)
  res.json(await returnAdminService.listReturns(query, authOf(req).role))
}

export const postReturnTransition: RequestHandler = async (req, res) => {
  const { id } = parseInput(returnIdSchema, req.params)
  const input = parseInput(returnTransitionSchema, req.body)
  res.json(
    await returnAdminService.transitionReturn(id, input, {
      actorId: authOf(req).userId,
      role: authOf(req).role,
    }),
  )
}
