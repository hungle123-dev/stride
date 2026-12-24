import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { MAX_PROMO_PERCENT, MIN_PROMO_PERCENT } from '../models/promo-code.ts'
import { promoCodeValue } from './order.schema.ts'

export const promoCodeListQuerySchema = z.strictObject(pagingShape)

export const promoCodeIdParamsSchema = z.strictObject({ id: z.uuid('Mã không hợp lệ') })

const percentRange = `Phần trăm giảm từ ${MIN_PROMO_PERCENT} đến ${MAX_PROMO_PERCENT}`

const editable = {
  percent: z
    .number()
    .int(percentRange)
    .min(MIN_PROMO_PERCENT, percentRange)
    .max(MAX_PROMO_PERCENT, percentRange),
  maxUses: z.number().int().min(1, 'Ít nhất 1 lượt').max(1_000_000),
  /** ISO 8601 kèm múi giờ; mã hết hạn từ đúng thời điểm này */
  expiresAt: z.iso
    .datetime({ offset: true, error: 'Thời điểm không hợp lệ' })
    .transform((value) => new Date(value)),
  isActive: z.boolean(),
}

export const createPromoCodeSchema = z.strictObject({
  ...editable,
  code: promoCodeValue,
  isActive: editable.isActive.default(true),
})

export type CreatePromoCodeInput = z.output<typeof createPromoCodeSchema>

/** Không đổi được `code`: đơn cũ ghi mã theo chữ; muốn mã khác thì tắt mã này, tạo mã mới. */
export const updatePromoCodeSchema = z.strictObject(editable).partial()

export type UpdatePromoCodeInput = z.output<typeof updatePromoCodeSchema>
