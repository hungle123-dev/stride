import express, { type Express, type Request } from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import { config } from './config.ts'
import { healthRouter } from './modules/health/index.ts'
import { paymentRouter } from './modules/order/index.ts'
import { apiRouter } from './routes.ts'
import { errorHandler, notFoundHandler } from './shared/http/error-handler.ts'
import { httpMetrics } from './shared/http/http-metrics.ts'
import { ipRateLimit } from './shared/http/ip-rate-limit.ts'
import { requestId } from './shared/http/request-id.ts'
import { logger as defaultLogger } from './shared/infra/logger.ts'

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
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as Request).requestId,
      serializers: {
        // Không ghi header, IP hay query string: ở đó có token, email và địa chỉ của khách
        req: ({ id, method, url }: { id: string; method: string; url: string }) => ({
          id,
          method,
          url: url.split('?')[0],
        }),
        res: ({ statusCode }: { statusCode: number }) => ({ statusCode }),
      },
    }),
  )
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))

  app.use(healthRouter)
  // Mặc định không ai được lưu phản hồi; chỉ route danh mục mở ra (cacheCatalog)
  app.use('/api/v1', (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  // Healthcheck và IPN không bị giới hạn: bộ giám sát và máy chủ VNPay gọi dồn từ vài IP. IPN đã
  // có chữ ký thay cho xác thực (BR-15)
  app.use('/api/v1', paymentRouter)
  app.use(
    '/api/v1',
    ipRateLimit({ max: config.RATE_LIMIT_PER_MINUTE, windowMs: 60_000 }),
    apiRouter,
  )

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
