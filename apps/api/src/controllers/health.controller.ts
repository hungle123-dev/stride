import type { RequestHandler } from 'express'
import { isDatabaseReady } from '../services/health.service.ts'
import { AppError } from '../utils/app-error.ts'

/** Liveness: tiến trình còn chạy. Không chạm database. */
export const getHealth: RequestHandler = (_req, res) => {
  res.json({ status: 'ok' })
}

/** Readiness: chỉ nhận traffic khi database sẵn sàng. */
export const getReadiness: RequestHandler = async (_req, res) => {
  if (!(await isDatabaseReady())) {
    throw new AppError('SERVICE_UNAVAILABLE', 503, { detail: 'Database không trả lời' })
  }
  res.json({ status: 'ok' })
}
