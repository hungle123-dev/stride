/** Mục của trang quản trị; các trang được thêm dần ở WEB-14 → 16. */
export const ADMIN_SECTIONS = [
  { to: '/admin/san-pham', label: 'Sản phẩm' },
  { to: '/admin/ton-kho', label: 'Sắp hết hàng' },
  { to: '/admin/don-hang', label: 'Đơn hàng' },
  { to: '/admin/danh-gia', label: 'Đánh giá' },
] as const
