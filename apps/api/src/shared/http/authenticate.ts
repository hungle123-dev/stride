import type { Request, RequestHandler } from 'express'
import { AppError } from '../infra/app-error.ts'
import { InvalidTokenError, verifyAccessToken, type AccessClaims } from '../infra/tokens.ts'
import { can, type Permission } from '../models/role.ts'

const BEARER = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/

const unauthenticated = () =>
  new AppError('UNAUTHENTICATED', { detail: 'Bạn cần đăng nhập để tiếp tục.' })

/**
 * Đọc access token từ header `Authorization` (không từ cookie, nên không bị CSRF; 06-security
 * mục 3). Thiếu, sai chữ ký hay hết hạn đều cùng 401, để client biết cần gọi /auth/refresh.
 */
export const authenticate: RequestHandler = async (req, res, next) => {
  const token = BEARER.exec(req.get('authorization') ?? '')?.[1]
  try {
    if (token === undefined) throw new InvalidTokenError('Missing bearer token')
    req.auth = await verifyAccessToken(token, new Date())
  } catch (error) {
    if (!(error instanceof InvalidTokenError)) throw error
    res.setHeader('WWW-Authenticate', 'Bearer')
    throw unauthenticated()
  }
  next()
}

const forbidden = () =>
  new AppError('FORBIDDEN', { detail: 'Bạn không có quyền thực hiện thao tác này.' })

/** Đặt sau `authenticate`. Thiếu quyền → 403: đã biết là ai, chỉ là không được phép. */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!can(authOf(req).role, permission)) throw forbidden()
    next()
  }
}

/** Người đang gọi; route quên `authenticate` thì trả 401 thay vì chạy tiếp với người lạ. */
export function authOf(req: Request): AccessClaims {
  if (req.auth === undefined) throw unauthenticated()
  return req.auth
}
