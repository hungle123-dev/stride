import type { RequestHandler } from 'express'
import { config } from '../config.ts'
import { AppError } from '../utils/app-error.ts'

const WEB_ORIGIN = new URL(config.WEB_ORIGIN).origin

/**
 * Chống CSRF cho endpoint xác thực bằng cookie (06-security mục 3). SameSite=Strict đã chặn
 * phần lớn; kiểm thêm `Origin` phòng trình duyệt cũ. Trình duyệt luôn gửi `Origin` với POST,
 * nên thiếu header cũng bị từ chối.
 */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  if (req.get('origin') !== WEB_ORIGIN) {
    throw new AppError('FORBIDDEN', 403, { detail: 'Yêu cầu không đến từ trang Stride' })
  }
  next()
}
