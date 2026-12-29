/**
 * Sự kiện gửi email không thuộc đơn nào. Chỉ mang id: phần còn lại đọc lúc gửi, nên token và
 * địa chỉ email không nằm trong hàng đợi (ADR-0011).
 */
export type MailEvent =
  | { type: 'EMAIL_LINK_REQUESTED'; payload: { tokenId: string } }
  | { type: 'STOCK_ALERT_DUE'; payload: { userId: string; skuId: string } }
  | { type: 'PASSWORD_CHANGED'; payload: { userId: string } }

export const passwordChanged = (userId: string): MailEvent => ({
  type: 'PASSWORD_CHANGED',
  payload: { userId },
})
