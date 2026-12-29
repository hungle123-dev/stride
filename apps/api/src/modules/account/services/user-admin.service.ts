import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import type { Role } from '../../../shared/models/role.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { recordAudit } from '../../audit/index.ts'
import type { AdminUserListQuery, AdminUserPatch } from '../http/user-admin.schema.ts'
import { revokeUserTokens } from '../repositories/refresh-token.repository.ts'
import {
  countOtherActiveAdmins,
  countUsers,
  findAdminUserById,
  findUsers,
  lockAdminChanges,
  updateUserAccess,
  type AdminUserRow,
} from '../repositories/user-admin.repository.ts'

export interface AdminUser {
  id: string
  email: string
  fullName: string
  role: Role
  isLocked: boolean
  orderCount: number
  createdAt: Date
}

const toAdminUser = ({
  lockedAt,
  emailVerifiedAt: _verified,
  _count,
  ...user
}: AdminUserRow): AdminUser => ({
  ...user,
  isLocked: lockedAt !== null,
  orderCount: _count.orders,
})

/** FR-ADM-14: mọi tài khoản, mới đăng ký trước. */
export async function listUsers({
  page,
  limit,
  ...filters
}: AdminUserListQuery): Promise<Page<AdminUser>> {
  const [total, rows] = await Promise.all([
    countUsers(filters),
    findUsers(filters, pageWindow({ page, limit })),
  ])
  return toPage(rows.map(toAdminUser), { page, limit }, total)
}

export interface UserUpdate {
  id: string
  patch: AdminUserPatch
  actorId: string
  now: Date
}

// Hai quản trị hạ quyền nhau cùng lúc: xếp hàng rồi mới đếm, để luôn còn một người
async function assertAnotherAdmin(id: string, tx: Db): Promise<void> {
  await lockAdminChanges(tx)
  if ((await countOtherActiveAdmins(id, tx)) > 0) return
  throw new AppError('FORBIDDEN', { detail: 'Phải còn ít nhất một quản trị đang mở.' })
}

/**
 * Đổi vai trò, khoá hay mở khoá. Không áp dụng cho chính mình, để quản trị không tự khoá cửa.
 * Khoá thì thu hồi mọi phiên trong cùng khoá dòng user với lần xoay token.
 */
export function updateUser({ id, patch, actorId, now }: UserUpdate): Promise<AdminUser> {
  if (id === actorId) {
    throw new AppError('FORBIDDEN', { detail: 'Bạn không tự đổi vai trò hay khoá mình được.' })
  }
  return withUserLock(id, async (tx) => {
    const current = await findAdminUserById(id, tx)
    if (current === null) throw notFound('tài khoản')
    const { role, isLocked } = patch
    const wasLocked = current.lockedAt !== null
    const log = { actorId, targetId: id, targetLabel: current.email }
    const losesAdmin = (role !== undefined && role !== 'ADMIN') || isLocked === true
    if (current.role === 'ADMIN' && !wasLocked && losesAdmin) await assertAnotherAdmin(id, tx)
    if (role !== undefined && role !== current.role) {
      // Vai trò nhân viên chỉ trao cho người đã chứng minh mình giữ hộp thư đó
      if (role !== 'CUSTOMER' && current.emailVerifiedAt === null) {
        throw new AppError('FORBIDDEN', { detail: 'Tài khoản này chưa xác minh email.' })
      }
      const change = { before: { role: current.role }, after: { role } }
      await recordAudit({ ...log, ...change, action: 'user.role' }, tx)
    }
    if (isLocked !== undefined && isLocked !== wasLocked) {
      const change = { before: { isLocked: wasLocked }, after: { isLocked } }
      await recordAudit({ ...log, ...change, action: 'user.lock' }, tx)
      if (isLocked) await revokeUserTokens({ userId: id }, now, tx)
    }
    const data = {
      ...(role !== undefined && { role }),
      // Khoá lại tài khoản đang khoá thì giữ mốc cũ
      ...(isLocked !== undefined && { lockedAt: isLocked ? (current.lockedAt ?? now) : null }),
    }
    return toAdminUser(await updateUserAccess(id, data, tx))
  })
}
