// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
import { lazy } from 'react'

/**
 * Tải riêng (WEB-13): phần đánh giá nằm cuối trang chi tiết, không cần cho lần vẽ đầu, nên không
 * tính vào JS tải ngay.
 */
export const ReviewSection = lazy(async () => ({
  default: (await import('./components/review-section.tsx')).ReviewSection,
}))

export const RatingLine = lazy(async () => ({
  default: (await import('./components/rating-line.tsx')).RatingLine,
}))

export const ReviewLink = lazy(async () => ({
  default: (await import('./components/review-link.tsx')).ReviewLink,
}))
