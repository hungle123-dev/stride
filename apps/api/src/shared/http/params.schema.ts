import { z } from 'zod'

export const slug = z.string().regex(/^[a-z0-9-]{1,100}$/, 'Slug không hợp lệ')

/** `:slug` của sản phẩm: catalog, đánh giá và yêu thích cùng đọc. */
export const slugParamsSchema = z.strictObject({ slug })
