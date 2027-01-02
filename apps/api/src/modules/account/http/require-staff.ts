import type { RequestHandler } from 'express'
import { authOf } from '../../../shared/http/authenticate.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import { permissionsOf } from '../../../shared/models/role.ts'
import { assertStaffTwoFactor } from '../services/two-factor.service.ts'
import { findCurrentRole } from '../services/user.service.ts'

/**
 * Cửa đầu của mọi route `/admin`: phải là nhân viên. Đọc lại vai trò từ database, nên hạ quyền có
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

/**
 * FR-AUTH-17: cửa thứ hai của `/admin`. Tách khỏi `requireStaff` vì nhân viên chưa bật hai lớp vẫn
 * phải gọi được `/me/two-factor` để bật.
 */
export const requireStaffTwoFactor: RequestHandler = async (req, _res, next) => {
  await assertStaffTwoFactor(authOf(req).userId)
  next()
}
