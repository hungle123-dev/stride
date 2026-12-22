import type { Request, RequestHandler } from 'express'
import { AppError } from '../utils/app-error.ts'
import { verifyAccessToken, type AccessClaims, type Role } from '../utils/tokens.ts'

const BEARER = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/

const unauthenticated = () =>
  new AppError('UNAUTHENTICATED', 401, { detail: 'Bạn cần đăng nhập để tiếp tục' })

/**
 * Đọc access token từ header `Authorization` (không từ cookie, nên không bị CSRF; 06-security
 * mục 3). Thiếu, sai chữ ký hay hết hạn đều cùng 401, để client biết cần gọi /auth/refresh.
 */
export const authenticate: RequestHandler = async (req, res, next) => {
  const match = BEARER.exec(req.get('authorization') ?? '')
  const claims = match?.[1] === undefined ? null : await verifyAccessToken(match[1], new Date())
  if (claims === null) {
    res.setHeader('WWW-Authenticate', 'Bearer')
    throw unauthenticated()
  }
  req.auth = claims
  next()
}

/** Đặt sau `authenticate`. Sai vai trò → 403: đã biết là ai, chỉ là không được phép. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (authOf(req).role !== role) {
      throw new AppError('FORBIDDEN', 403, { detail: 'Bạn không có quyền thực hiện thao tác này' })
    }
    next()
  }
}

/** Người đang gọi; route quên `authenticate` thì trả 401 thay vì chạy tiếp với người lạ. */
export function authOf(req: Request): AccessClaims {
  if (req.auth === undefined) throw unauthenticated()
  return req.auth
}
