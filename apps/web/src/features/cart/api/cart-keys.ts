/** Dưới ['me', …] nên bị xoá khi phiên đổi hay hết (use-session.ts). */
export const cartKeys = {
  all: ['me', 'cart'] as const,
  /** true: lần gộp giỏ tạm có dòng không vào đủ, khách chưa đóng câu báo. */
  mergeNotice: ['me', 'cart-merge-notice'] as const,
}
