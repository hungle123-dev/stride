import type { AdminUser } from '@/features/admin/api/admin-users-api.ts'

export const ROLE_LABELS: Record<AdminUser['role'], string> = {
  CUSTOMER: 'Khách',
  WAREHOUSE: 'Nhân viên kho',
  SALES: 'Bán hàng',
  ADMIN: 'Quản trị',
}
