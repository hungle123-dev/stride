// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { reviewAdminRouter } from './http/review-admin.routes.ts'
export { reviewRouter } from './http/review.routes.ts'
export { countReviewsCreatedSince } from './repositories/review-admin.repository.ts'
export { reviewDocs } from './http/review.docs.ts'
