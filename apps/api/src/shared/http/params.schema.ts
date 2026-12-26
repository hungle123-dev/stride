import { z } from 'zod'

/** Một giới hạn cho cả lúc tạo và lúc mở: slug đã tạo được thì trang phải mở được. */
export const MAX_SLUG_LENGTH = 120

export const slug = z
  .string()
  .max(MAX_SLUG_LENGTH, 'Slug quá dài')
  .regex(/^[a-z0-9-]+$/, 'Slug không hợp lệ')

/** `:slug` của sản phẩm: catalog, đánh giá và yêu thích cùng đọc. */
export const slugParamsSchema = z.strictObject({ slug })
