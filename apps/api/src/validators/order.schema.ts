import { z } from 'zod'

/**
 * Client tự sinh, thường là UUID (FR-ORD-04). Giới hạn ký tự để key an toàn khi ghi log và
 * không dài tuỳ ý trong index.
 */
export const idempotencyKeySchema = z
  .string('Thiếu header Idempotency-Key')
  .regex(/^[\w-]{8,100}$/, 'Idempotency-Key gồm 8–100 ký tự chữ, số, gạch')

/** Express đưa tên header về chữ thường; các header khác bị bỏ qua. */
export const orderHeadersSchema = z.object({ 'idempotency-key': idempotencyKeySchema })

export const placeOrderSchema = z.strictObject({
  addressId: z.uuid('Mã địa chỉ không hợp lệ'),
  note: z
    .string()
    .trim()
    .max(500, 'Ghi chú tối đa 500 ký tự')
    .optional()
    .transform((note) => (note === '' ? undefined : note)),
  /** Tổng khách đã thấy; khác tổng server tính → PRICE_CHANGED (BR-06). */
  expectedTotal: z.number('Thiếu tổng tiền').int().nonnegative(),
})

export type PlaceOrderInput = z.output<typeof placeOrderSchema>
