import type { IconName } from '@/components/display/icon.tsx'
import type { Permission } from '@/lib/api-client.ts'

export interface AdminSection {
  to: string
  label: string
  icon: IconName
  /** Thiếu quyền này thì không thấy mục (FR-ADM-12). */
  permission: Permission
  /** Số việc đang chờ hiện cạnh mục này. */
  badge?: 'pending' | 'lowStock'
}

/** Mục của trang quản trị (WEB-13 → 16, WEB-25). */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { to: '/admin', label: 'Tổng quan', icon: 'home', permission: 'report:view' },
  {
    to: '/admin/don-hang',
    label: 'Đơn hàng',
    icon: 'bag',
    permission: 'order:manage',
    badge: 'pending',
  },
  { to: '/admin/doi-tra', label: 'Trả hàng', icon: 'return', permission: 'return:manage' },
  { to: '/admin/doi-soat', label: 'Đối soát', icon: 'check', permission: 'refund:record' },
  { to: '/admin/san-pham', label: 'Sản phẩm', icon: 'box', permission: 'catalog:manage' },
  {
    to: '/admin/ton-kho',
    label: 'Tồn kho',
    icon: 'alert',
    permission: 'stock:view',
    badge: 'lowStock',
  },
  { to: '/admin/danh-muc', label: 'Danh mục', icon: 'menu', permission: 'catalog:manage' },
  { to: '/admin/danh-gia', label: 'Đánh giá', icon: 'star', permission: 'review:moderate' },
  { to: '/admin/mo-ban', label: 'Mở bán', icon: 'clock', permission: 'catalog:manage' },
  { to: '/admin/ma-giam-gia', label: 'Mã giảm giá', icon: 'tag', permission: 'promo:manage' },
  { to: '/admin/khach-hang', label: 'Tài khoản', icon: 'user', permission: 'user:manage' },
  { to: '/admin/nhat-ky', label: 'Nhật ký', icon: 'clock', permission: 'audit:view' },
]
