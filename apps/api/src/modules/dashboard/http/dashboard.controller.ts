import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import * as dashboardService from '../services/dashboard.service.ts'
import { dashboardQuerySchema } from './dashboard.schema.ts'

export const getDashboard: RequestHandler = async (req, res) => {
  const { days } = parseInput(dashboardQuerySchema, req.query)
  res.json(await dashboardService.getDashboard(days, new Date()))
}
