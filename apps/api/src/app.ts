import express, { type Express, type Request } from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import { config } from './config.ts'
import { errorHandler, notFoundHandler } from './middlewares/error-handler.ts'
import { httpMetrics } from './middlewares/http-metrics.ts'
import { ipRateLimit } from './middlewares/ip-rate-limit.ts'
import { requestId } from './middlewares/request-id.ts'
import { healthRouter } from './routes/health.routes.ts'
import { apiRouter } from './routes/index.ts'
import { logger as defaultLogger } from './utils/logger.ts'

export interface AppOptions {
  /** Mặc định là logger chung; test truyền logger ghi vào bộ nhớ để đọc lại log. */
  logger?: Logger
}

/** Lắp middleware và routes. Không gọi listen, để test dùng thẳng với Supertest. */
export function createApp({ logger = defaultLogger }: AppOptions = {}): Express {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', config.TRUST_PROXY)
  app.use(requestId)
  app.use(httpMetrics)
  // pino-http chỉ thấy kiểu IncomingMessage; requestId đã được middleware ở trên gắn vào.
  app.use(pinoHttp({ logger, genReqId: (req) => (req as Request).requestId }))
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))

  app.use(healthRouter)
  // Healthcheck không bị giới hạn, để bộ giám sát không bị chặn
  app.use(
    '/api/v1',
    ipRateLimit({ max: config.RATE_LIMIT_PER_MINUTE, windowMs: 60_000 }),
    apiRouter,
  )

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
