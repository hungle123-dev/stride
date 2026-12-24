import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'

/** BR-20 */
const MAX_COMMENT_LENGTH = 2_000

/**
 * Nhận xét là văn bản thuần, không bắt buộc; chỉ có khoảng trắng thì coi như không có. Không lọc
 * HTML ở đây: web hiện nhận xét dạng chữ (React tự thoát ký tự), nên `<b>` hiện đúng là `<b>`.
 */
export const reviewInputSchema = z.strictObject({
  rating: z.number('Chọn số sao').int('Số sao là số nguyên').min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(MAX_COMMENT_LENGTH, `Nhận xét tối đa ${MAX_COMMENT_LENGTH} ký tự`)
    .nullish()
    .transform((value) => (value ? value : null)),
})

export type ReviewInput = z.output<typeof reviewInputSchema>

export const reviewListQuerySchema = z.strictObject(pagingShape)
