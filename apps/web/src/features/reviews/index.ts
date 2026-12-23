// Phần của reviews/ mà tính năng khác được dùng (ADR-0009). Import từ ngoài chỉ qua file này.
import { lazy } from 'react'

/**
 * Tải riêng (WEB-13): phần đánh giá nằm cuối trang chi tiết, không cần cho lần vẽ đầu, nên không
 * tính vào JS tải ngay.
 */
export const ReviewSection = lazy(async () => ({
  default: (await import('./review-section.tsx')).ReviewSection,
}))
