import type { IconName } from '@/components/display/icon.tsx'

/** Các trang tài khoản của khách: menu trên header và cột trái trang tài khoản dùng chung. */
export const ACCOUNT_LINKS: readonly { to: string; label: string; icon: IconName }[] = [
  { to: '/tai-khoan', label: 'Tổng quan', icon: 'user' },
  { to: '/tai-khoan/don-hang', label: 'Đơn hàng', icon: 'bag' },
  { to: '/tai-khoan/dia-chi', label: 'Địa chỉ', icon: 'pin' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích', icon: 'heart' },
]
