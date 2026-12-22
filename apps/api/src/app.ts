import express, { type Express, type Request } from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { config } from './config.ts'
import { errorHandler, notFoundHandler } from './middlewares/error-handler.ts'
import { ipRateLimit } from './middlewares/ip-rate-limit.ts'
import { requestId } from './middlewares/request-id.ts'
import { healthRouter } from './routes/health.routes.ts'
import { apiRouter } from './routes/index.ts'
import { logger } from './utils/logger.ts'

/** Lắp middleware và routes. Không gọi listen, để test dùng thẳng với Supertest. */
export function createApp(): Express {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', config.TRUST_PROXY)
  app.use(requestId)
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
