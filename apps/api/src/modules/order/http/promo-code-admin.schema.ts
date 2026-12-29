import { z } from 'zod'
import { instant } from '../../../shared/http/date.schema.ts'
import { idParams, version, versionedPatch } from '../../../shared/http/params.schema.ts'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { MAX_PROMO_PERCENT, MIN_PROMO_PERCENT } from '../models/promo-code.ts'
import { promoCodeValue } from './order.schema.ts'

export const promoCodeListQuerySchema = z.strictObject(pagingShape)

export const promoCodeIdParamsSchema = idParams('Mã không hợp lệ')

const percentRange = `Phần trăm giảm từ ${MIN_PROMO_PERCENT} đến ${MAX_PROMO_PERCENT}`

const editable = {
  percent: z
    .number(percentRange)
    .int(percentRange)
    .min(MIN_PROMO_PERCENT, percentRange)
    .max(MAX_PROMO_PERCENT, percentRange),
  maxUses: z
    .number('Nhập số lượt')
    .int('Số lượt là số nguyên')
    .min(1, 'Ít nhất 1 lượt')
    .max(1_000_000, 'Tối đa 1.000.000 lượt'),
  /** null là không giới hạn */
  perUserLimit: z
    .number('Số lượt là số nguyên')
    .int('Số lượt là số nguyên')
    .min(1, 'Ít nhất 1 lượt, hoặc để trống')
    .max(1000, 'Tối đa 1.000 lượt')
    .nullable(),
  /** ISO 8601 kèm múi giờ; mã hết hạn từ đúng thời điểm này */
  expiresAt: instant,
  isActive: z.boolean(),
}

export const createPromoCodeSchema = z.strictObject({
  ...editable,
  code: promoCodeValue,
  perUserLimit: editable.perUserLimit.default(null),
  // Chỉ chặn lúc tạo; khi sửa thì đặt hạn về quá khứ là một cách kết thúc mã
  expiresAt: editable.expiresAt.refine((at) => at.getTime() > Date.now(), 'Hạn phải ở tương lai'),
  isActive: editable.isActive.default(true),
})

export type CreatePromoCodeInput = z.output<typeof createPromoCodeSchema>

/** Không đổi được `code`: đơn cũ ghi mã theo chữ; muốn mã khác thì tắt mã này, tạo mã mới. */
export const updatePromoCodeSchema = versionedPatch(
  z.strictObject({ ...z.object(editable).partial().shape, version }),
)

export type UpdatePromoCodeInput = z.output<typeof updatePromoCodeSchema>
