/** Dưới ['me', …] nên bị xoá khi phiên đổi hay hết (use-session.ts). */
export const cartKeys = {
  all: ['me', 'cart'] as const,
  /** true: lần gộp giỏ tạm có dòng không vào đủ, khách chưa đóng câu báo. */
  /** Giá giỏ tạm; không dưới ['me'] vì khách chưa đăng nhập. */
  guest: ['guest-cart'] as const,
  mergeNotice: ['me', 'cart-merge-notice'] as const,
}
