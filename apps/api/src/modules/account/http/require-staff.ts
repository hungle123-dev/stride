import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import { permissionsOf } from '../../../shared/models/role.ts'
import { findCurrentRole } from '../services/user.service.ts'

/**
 * Cửa của mọi route `/admin`: phải là nhân viên. Đọc lại vai trò từ database, nên hạ quyền có
 * hiệu lực ngay chứ không chờ access token cũ hết hạn.
 */
export const requireStaff: RequestHandler = async (req, _res, next) => {
  const auth = authOf(req)
  const role = await findCurrentRole(auth.userId)
  if (role === undefined || permissionsOf(role).length === 0) {
    throw new AppError('FORBIDDEN', { detail: 'Bạn không có quyền thực hiện thao tác này.' })
  }
  req.auth = { ...auth, role }
  next()
}
