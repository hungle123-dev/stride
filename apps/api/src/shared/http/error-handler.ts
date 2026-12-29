import type { ErrorRequestHandler, RequestHandler, Response } from 'express'
import { AppError, ERROR_STATUS, ERROR_TITLES, type ErrorCode } from '../infra/app-error.ts'
import { problemResponses } from '../infra/metrics.ts'

interface ProblemInput {
  code: ErrorCode
  detail?: string | undefined
  errors?: readonly unknown[] | undefined
}

/** Ghi phản hồi lỗi theo RFC 9457 (docs/05-api.md mục 3). */
function sendProblem(res: Response, requestId: string, problem: ProblemInput): void {
  const status = ERROR_STATUS[problem.code]
  // NFR-13: đếm theo mã lỗi, trong đó có OUT_OF_STOCK
  problemResponses.inc({ code: problem.code })
  res
    .status(status)
    .type('application/problem+json')
    .json({
      type: `https://stride.local/errors/${problem.code.toLowerCase().replaceAll('_', '-')}`,
      title: ERROR_TITLES[problem.code],
      status,
      code: problem.code,
      ...(problem.detail !== undefined && { detail: problem.detail }),
      requestId,
      ...(problem.errors !== undefined && { errors: problem.errors }),
    })
}

/**
 * Lỗi 4xx đáng để ý về bảo mật hoặc dữ liệu (08-operations mục 4): ghi `warn` để thấy được
 * dò mật khẩu hay token bị lộ. Chỉ ghi mã lỗi, không ghi body hay lỗi gốc.
 */
const WARN_CODES: ReadonlySet<ErrorCode> = new Set([
  'INVALID_CREDENTIALS',
  'TOKEN_REUSED',
  'TOO_MANY_REQUESTS',
  'VERSION_CONFLICT',
])

/** Lỗi do body-parser của Express ném ra (JSON hỏng, body quá lớn). */
function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return typeof error === 'object' && error !== null && 'type' in error && 'status' in error
}

function isClientError(error: unknown): boolean {
  if (!(error instanceof Error) || !('status' in error)) return false
  return typeof error.status === 'number' && error.status >= 400 && error.status < 500
}

/**
 * SQLSTATE mà thử lại sẽ qua: deadlock, hết hạn chờ khoá (lock_timeout), chạy lâu
 * (statement_timeout), database đang tắt hay đang khởi động.
 */
const RETRYABLE_STATES = new Set(['40P01', '55P03', '57014', '57P01', '57P03'])
// P2028: không kịp mở transaction, gặp cả ở câu đọc thường vì Prisma tự mở transaction cho một số
// câu (PERF-09). P2034: xung đột ghi hay deadlock. P1001, P1017: không nối được, mất kết nối
const RETRYABLE_CODES = new Set(['P2028', 'P2034', 'P1001', 'P1017'])
const LOST_DATABASE = new Set(['DatabaseNotReachable', 'ConnectionClosed', 'SocketTimeout'])

const CONNECT_TIMEOUTS = [
  'timeout exceeded when trying to connect',
  'Connection terminated due to connection timeout',
]

interface AdapterCause {
  kind?: string
  originalCode?: string
}

function adapterCause(error: object): AdapterCause {
  const meta = 'meta' in error ? error.meta : undefined
  const adapter = (meta as { driverAdapterError?: { cause?: AdapterCause } })?.driverAdapterError
  return adapter?.cause ?? {}
}

/** Database bận hay mất, không phải lỗi của app: trả 503 để khách thử lại. */
function isUnavailable(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  if ('code' in error && RETRYABLE_CODES.has(String(error.code))) return true
  // Hai câu của `pg` khi chờ kết nối quá hạn: chờ trong pool, và đang nối thì hết giờ
  if (CONNECT_TIMEOUTS.some((message) => error.message.startsWith(message))) return true
  const { kind = '', originalCode = '' } = adapterCause(error)
  return LOST_DATABASE.has(kind) || RETRYABLE_STATES.has(originalCode)
}

export const notFoundHandler: RequestHandler = (req, res) => {
  sendProblem(res, req.requestId, {
    code: 'NOT_FOUND',
    detail: `Không có ${req.method} ${req.path}.`,
  })
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  // Đã gửi một phần phản hồi thì không ghi thêm được; để Express đóng kết nối.
  if (res.headersSent) return next(error)

  if (isUnavailable(error)) {
    req.log.error({ err: error }, 'database unavailable')
    res.set('Retry-After', '5')
    return sendProblem(res, req.requestId, {
      code: 'SERVICE_UNAVAILABLE',
      detail: 'Hệ thống đang quá tải. Hãy thử lại sau ít giây.',
    })
  }

  if (error instanceof AppError) {
    if (error.status >= 500) req.log.error({ err: error }, 'app error')
    else if (WARN_CODES.has(error.code)) req.log.warn({ code: error.code }, 'security event')
    res.set(error.headers)
    return sendProblem(res, req.requestId, error)
  }

  if (isBodyParserError(error) && error.type === 'entity.parse.failed') {
    return sendProblem(res, req.requestId, {
      code: 'VALIDATION_ERROR',
      detail: 'Body không phải JSON hợp lệ.',
    })
  }
  if (isBodyParserError(error) && error.type === 'entity.too.large') {
    return sendProblem(res, req.requestId, { code: 'PAYLOAD_TOO_LARGE' })
  }

  // body-parser (charset lạ, gzip hỏng) và router (URL giải mã không được) gắn `status` 4xx: lỗi của
  // request, không tính vào tỉ lệ 5xx
  if (isClientError(error)) {
    return sendProblem(res, req.requestId, {
      code: 'VALIDATION_ERROR',
      detail: 'Request không đúng định dạng.',
    })
  }

  // Lỗi không lường trước: log đầy đủ, nhưng không trả stack hay câu SQL cho client.
  req.log.error({ err: error }, 'unhandled error')
  return sendProblem(res, req.requestId, { code: 'INTERNAL_ERROR' })
}
