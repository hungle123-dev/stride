import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { RETURN_STATUSES } from '../models/return.ts'

export const returnRequestSchema = z.strictObject({
  reason: z.string().trim().min(1, 'Nhập lý do').max(500),
  items: z
    .array(z.strictObject({ skuId: z.uuid(), quantity: z.number().int().min(1) }))
    .min(1, 'Chọn ít nhất một món')
    .refine((items) => new Set(items.map((i) => i.skuId)).size === items.length, 'Món bị lặp'),
})

export type ReturnRequestInput = z.output<typeof returnRequestSchema>

export const returnListQuerySchema = z.strictObject({
  status: z.enum(RETURN_STATUSES).optional(),
  ...pagingShape,
})

export type ReturnListQuery = z.output<typeof returnListQuerySchema>

export const returnIdSchema = idParams('Mã yêu cầu không hợp lệ')

export const returnTransitionSchema = z.strictObject({
  to: z.enum(RETURN_STATUSES),
  note: z.string().trim().min(1).max(500).optional(),
})

export type ReturnTransitionInput = z.output<typeof returnTransitionSchema>
