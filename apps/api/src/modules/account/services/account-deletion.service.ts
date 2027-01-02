import { randomBytes } from 'node:crypto'
import { AppError, fieldError } from '../../../shared/infra/app-error.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { hashPassword, verifyPassword } from '../infra/password.ts'
import { deleteAccountData, hasOpenBusiness } from '../repositories/account-deletion.repository.ts'
import { findUserById } from '../repositories/user.repository.ts'

/** FR-AUTH-15: khách tự xoá tài khoản. Không hoàn tác được, nên hỏi lại mật khẩu. */
export async function deleteAccount(userId: string, currentPassword: string, now: Date) {
  await guardAttempt('currentPassword', userId, now)
  const user = await findUserById(userId)
  const wrongPassword = () => fieldError('currentPassword', 'Mật khẩu hiện tại không đúng')
  if (user === null || !(await verifyPassword(user.passwordHash, currentPassword))) {
    throw wrongPassword()
  }
  // Mật khẩu không ai biết, để không đăng nhập lại được bằng địa chỉ thay thế
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'))
  // Đặt hàng cũng giữ khoá này, nên không có đơn mới chen vào giữa lúc kiểm và lúc xoá
  await withUserLock(userId, async (tx) => {
    const current = await findUserById(userId, tx)
    if (current?.passwordHash !== user.passwordHash) throw wrongPassword()
    if (current.role !== 'CUSTOMER') {
      throw new AppError('FORBIDDEN', { detail: 'Tài khoản nhân viên không tự xoá được.' })
    }
    if (await hasOpenBusiness(userId, now, tx)) {
      throw new AppError('ACCOUNT_IN_USE', {
        detail:
          'Còn đơn đang xử lý, yêu cầu trả hàng đang mở, khoản chờ hoàn tiền, hoặc lần thanh toán trong 24 giờ qua chưa có kết quả.',
      })
    }
    await deleteAccountData({ userId, passwordHash, now }, tx)
  })
}
