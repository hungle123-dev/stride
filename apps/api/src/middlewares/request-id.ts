import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'

export const REQUEST_ID_HEADER = 'X-Request-Id'

// Chỉ nhận id của client khi ngắn và an toàn để ghi vào log.
const SAFE_REQUEST_ID = /^[\w.-]{1,128}$/

/** Lấy `X-Request-Id` của client hoặc tự sinh; luôn trả lại trong header phản hồi. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(REQUEST_ID_HEADER)
  const id = incoming !== undefined && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID()
  req.requestId = id
  res.setHeader(REQUEST_ID_HEADER, id)
  next()
}
