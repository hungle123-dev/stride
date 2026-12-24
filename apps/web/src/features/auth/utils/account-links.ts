import type { IconName } from '@/components/ui/icon.tsx'

/** Các trang tài khoản của khách: menu trên header và cột trái trang tài khoản dùng chung. */
export const ACCOUNT_LINKS: readonly { to: string; label: string; icon: IconName }[] = [
  { to: '/tai-khoan/don-hang', label: 'Đơn của tôi', icon: 'bag' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích', icon: 'heart' },
  { to: '/tai-khoan/dia-chi', label: 'Sổ địa chỉ', icon: 'user' },
]
