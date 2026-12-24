import type { IconName } from '@/components/display/icon.tsx'

interface AdminSection {
  to: string
  label: string
  icon: IconName
  /** Số việc đang chờ hiện cạnh mục này. */
  badge?: 'pending' | 'lowStock'
}

/** Mục của trang quản trị (WEB-13 → 16, WEB-25). */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { to: '/admin', label: 'Tổng quan', icon: 'home' },
  { to: '/admin/san-pham', label: 'Sản phẩm', icon: 'box' },
  { to: '/admin/ton-kho', label: 'Sắp hết hàng', icon: 'alert', badge: 'lowStock' },
  { to: '/admin/don-hang', label: 'Đơn hàng', icon: 'bag', badge: 'pending' },
  { to: '/admin/danh-gia', label: 'Đánh giá', icon: 'star' },
]
