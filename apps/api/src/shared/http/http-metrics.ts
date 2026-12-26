import type { Request, RequestHandler } from 'express'
import { httpRequestDuration, UNMATCHED_ROUTE } from '../infra/metrics.ts'
import { nameRequestSpan } from '../infra/trace.ts'

/**
 * Ghi lại route mẫu (`/api/v1/orders/:code`) lúc Express khớp route. Đọc `req.baseUrl` ở cuối
 * request không được: handler ném lỗi thì router đã trả `baseUrl` về rỗng trước khi
 * errorHandler trả lời, nên lúc khớp là lúc duy nhất còn đủ cả tiền tố.
 */
function captureRoutePattern(req: Request): () => string {
  let route: Request['route']
  let pattern: string | undefined
  Object.defineProperty(req, 'route', {
    configurable: true,
    enumerable: true,
    get: () => route,
    set: (value: Request['route']) => {
      route = value
      if (value === undefined) return
      pattern = `${req.baseUrl}${String(value.path)}`
      nameRequestSpan(req.method, pattern)
    },
  })
  return () => pattern ?? UNMATCHED_ROUTE
}

/** NFR-13: thời gian phản hồi theo method, route mẫu và mã trạng thái. */
export const httpMetrics: RequestHandler = (req, res, next) => {
  const end = httpRequestDuration.startTimer()
  const routePattern = captureRoutePattern(req)
  res.on('finish', () => {
    end({ method: req.method, route: routePattern(), status: String(res.statusCode) })
  })
  next()
}
