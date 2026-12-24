import type { RequestHandler } from 'express'
import { AppError } from '../../../shared/infra/app-error.ts'
import * as healthService from '../services/health.service.ts'

/** Liveness: tiến trình còn chạy. Không chạm database. */
export const getHealth: RequestHandler = (_req, res) => {
  res.json({ status: 'ok' })
}

/** Readiness: chỉ nhận traffic khi database sẵn sàng. */
export const getReadiness: RequestHandler = async (_req, res) => {
  if (!(await healthService.isDatabaseReady())) {
    throw new AppError('SERVICE_UNAVAILABLE', { detail: 'Database không trả lời.' })
  }
  res.json({ status: 'ok' })
}
