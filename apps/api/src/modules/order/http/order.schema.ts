import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { SHIPPING_METHODS } from '../../../shared/models/shipping.ts'
import { PROMO_CODE_PATTERN } from '../models/promo-code.ts'

/**
 * Client tự sinh, thường là UUID (FR-ORD-04). Giới hạn ký tự để key an toàn khi ghi log và
 * không dài tuỳ ý trong index.
 */
const idempotencyKeySchema = z
  .string('Thiếu header Idempotency-Key')
  .regex(/^[\w-]{8,100}$/, 'Idempotency-Key gồm 8–100 ký tự chữ, số, gạch')

/** Express đưa tên header về chữ thường; các header khác bị bỏ qua. */
export const orderHeadersSchema = z.object({ 'idempotency-key': idempotencyKeySchema })

/** Không gửi thì giao tiêu chuẩn, như trước ORD-12. */
const shippingMethodSchema = z
  .enum(SHIPPING_METHODS, 'Cách giao là STANDARD hoặc EXPRESS')
  .default('STANDARD')

export const promoCodeValue = z
  .string()
  .trim()
  .toUpperCase()
  .regex(PROMO_CODE_PATTERN, 'Mã giảm giá gồm 3–20 chữ và số')

/** Khách gõ chữ thường hay thừa khoảng trắng vẫn nhận; ô để trống nghĩa là không dùng mã. */
const promoCodeSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  promoCodeValue.optional(),
)

export const checkoutQuoteSchema = z.strictObject({
  shippingMethod: shippingMethodSchema,
  promoCode: promoCodeSchema,
})

export type CheckoutQuoteInput = z.output<typeof checkoutQuoteSchema>

export const placeOrderSchema = z.strictObject({
  addressId: z.uuid('Mã địa chỉ không hợp lệ'),
  note: z
    .string()
    .trim()
    .max(500, 'Ghi chú tối đa 500 ký tự')
    .optional()
    .transform((note) => (note === '' ? undefined : note)),
  /** Mặc định COD, như trước PAY-01; ONLINE thì phản hồi có `paymentUrl` (FR-PAY-01). */
  paymentMethod: z
    .enum(['COD', 'ONLINE'], 'Phương thức thanh toán là COD hoặc ONLINE')
    .default('COD'),
  shippingMethod: shippingMethodSchema,
  promoCode: promoCodeSchema,
  /** Tổng khách đã thấy; khác tổng server tính → PRICE_CHANGED (BR-06). */
  expectedTotal: z.number('Thiếu tổng tiền').int().nonnegative(),
  /** Bản chụp các dòng đang hiển thị. Tùy chọn để các client cũ vẫn gửi lại đơn được. */
  expectedLines: z
    .array(
      z.strictObject({
        skuId: z.uuid(),
        quantity: z.number().int().positive(),
        unitPrice: z.number().int().nonnegative(),
      }),
    )
    .min(1)
    .max(20)
    .optional(),
})

export type PlaceOrderInput = z.output<typeof placeOrderSchema>

/** Mua ngay ở đợt mở bán: một đôi, trả online, không mã giảm giá. */
export const dropOrderSchema = z.strictObject({
  skuId: z.uuid('Size không hợp lệ'),
  addressId: z.uuid('Mã địa chỉ không hợp lệ'),
  shippingMethod: shippingMethodSchema,
  expectedTotal: z.number('Thiếu tổng tiền').int().nonnegative(),
})

export type DropOrderInput = z.output<typeof dropOrderSchema>

export const dropOrderParamsSchema = z.strictObject({ id: z.uuid('Mã đợt mở bán không hợp lệ') })

export const orderListQuerySchema = z.strictObject(pagingShape)

export type OrderListQuery = z.output<typeof orderListQuerySchema>

/** Mã đơn khách gõ hay dán có thể là chữ thường; định dạng ở FR-ORD-06. */
export const orderCodeParamsSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^STR-\d{6}-[2-9A-HJ-NP-Z]{6}$/, 'Mã đơn không hợp lệ'),
})

export const cancelOrderSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .max(500, 'Lý do tối đa 500 ký tự')
    .optional()
    .transform((reason) => (reason === '' ? undefined : reason)),
})
