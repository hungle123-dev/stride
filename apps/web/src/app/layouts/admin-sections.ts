import type { IconName } from '@/components/ui/icon.tsx'

/** Mục của trang quản trị (WEB-14 → 16, WEB-25). */
export const ADMIN_SECTIONS: readonly { to: string; label: string; icon: IconName }[] = [
  { to: '/admin/san-pham', label: 'Sản phẩm', icon: 'tag' },
  { to: '/admin/ton-kho', label: 'Sắp hết hàng', icon: 'alert' },
  { to: '/admin/don-hang', label: 'Đơn hàng', icon: 'bag' },
  { to: '/admin/danh-gia', label: 'Đánh giá', icon: 'star' },
]
