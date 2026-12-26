import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'
import { adminSearch, pagingShape, queryInt } from '../../../shared/http/query.schema.ts'

export const skuIdParamsSchema = idParams('Mã SKU không hợp lệ')

/** `version` là giá trị nhân viên đang thấy (ADR-0005). */
export const setStockSchema = z.strictObject({
  stock: z.number().int('Tồn kho phải là số nguyên').min(0, 'Tồn kho không được âm').max(100_000),
  version: z.number().int().min(0),
})

export const lowStockQuerySchema = z.strictObject({
  threshold: queryInt(0, 1000).default(3),
  ...pagingShape,
})

/** `low`: tồn ≤ 3, `out`: tồn 0; cả hai chỉ tính hàng đang bán, như số ở trang tổng quan. */
export const skuListQuerySchema = z.strictObject({
  q: adminSearch,
  stock: z.enum(['all', 'low', 'out']).default('all'),
  ...pagingShape,
})

export type SkuListQuery = z.output<typeof skuListQuerySchema>
export type SetStockInput = z.output<typeof setStockSchema>
export type LowStockQuery = z.output<typeof lowStockQuerySchema>
