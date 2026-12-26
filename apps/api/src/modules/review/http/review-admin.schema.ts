import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'
import { adminSearch, pagingShape } from '../../../shared/http/query.schema.ts'

export const adminReviewListQuerySchema = z.strictObject({
  /** Slug sản phẩm (FR-REV-05) */
  product: z
    .string()
    .regex(/^[a-z0-9-]{1,100}$/, 'Slug không hợp lệ')
    .optional(),
  status: z.enum(['VISIBLE', 'HIDDEN']).optional(),
  /** Một phần tên sản phẩm, không phân biệt dấu (FR-REV-05) */
  q: adminSearch,
  ...pagingShape,
})

export type AdminReviewListQuery = z.output<typeof adminReviewListQuerySchema>

export const reviewIdParamsSchema = idParams('Mã đánh giá không hợp lệ')

/** BR-21: nhân viên chỉ ẩn hay hiện, không sửa nội dung đánh giá của khách. */
export const reviewVisibilitySchema = z.strictObject({ isHidden: z.boolean() })
