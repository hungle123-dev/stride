import type { ErrorRequestHandler, RequestHandler, Response } from 'express'
import { AppError, ERROR_STATUS, ERROR_TITLES, type ErrorCode } from '../utils/app-error.ts'
import { problemResponses } from '../utils/metrics.ts'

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

export const notFoundHandler: RequestHandler = (req, res) => {
  sendProblem(res, req.requestId, {
    code: 'NOT_FOUND',
    detail: `Không có ${req.method} ${req.path}.`,
  })
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  // Đã gửi một phần phản hồi thì không ghi thêm được; để Express đóng kết nối.
  if (res.headersSent) return next(error)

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

  // Lỗi không lường trước: log đầy đủ, nhưng không trả stack hay câu SQL cho client.
  req.log.error({ err: error }, 'unhandled error')
  return sendProblem(res, req.requestId, { code: 'INTERNAL_ERROR' })
}
