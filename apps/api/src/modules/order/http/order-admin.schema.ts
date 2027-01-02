import { z } from 'zod'
import { day } from '../../../shared/http/date.schema.ts'
import { adminSearch, pagingShape } from '../../../shared/http/query.schema.ts'
import { CARRIER_CODES } from '../../../shared/models/carrier.ts'
import { ADMIN_ORDER_SORTS } from '../models/admin-order-sort.ts'
import { ORDER_STATUSES } from '../models/order-status.ts'
import { orderCodeParamsSchema } from './order.schema.ts'

export const adminOrderListQuerySchema = z
  .strictObject({
    status: z.enum(ORDER_STATUSES).optional(),
    from: day.optional(),
    to: day.optional(),
    /** Một phần mã đơn, email hoặc tên khách */
    q: adminSearch,
    /** BR-17: chỉ đơn đã huỷ mà đã thu tiền, cần hoàn tay ở cổng */
    needsRefund: z
      .literal('true', 'chỉ nhận true')
      .transform(() => true as const)
      .optional(),
    /** FR-PAY-09: chỉ đơn có khoản bị cổng nghi, chưa có kết quả */
    underReview: z
      .literal('true', 'chỉ nhận true')
      .transform(() => true as const)
      .optional(),
    sort: z.enum(ADMIN_ORDER_SORTS).default('newest'),
    ...pagingShape,
  })
  // Chuỗi YYYY-MM-DD so sánh theo thứ tự chữ cũng là thứ tự ngày
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    path: ['to'],
    message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi',
  })

export type AdminOrderListQuery = z.output<typeof adminOrderListQuerySchema>

const trackingCode = z.string().trim().min(1, 'Nhập mã vận đơn').max(50)

/** `version` là giá trị nhân viên đang thấy ở chi tiết đơn (FR-ADM-07). */
export const transitionSchema = z.strictObject({
  to: z.enum(ORDER_STATUSES),
  reason: z.string().trim().min(1, 'Nhập lý do').max(500).optional(),
  version: z.number().int().min(0),
  trackingCode: trackingCode.optional(),
  carrier: z.enum(CARRIER_CODES).optional(),
  restock: z.boolean().optional(),
})

export type TransitionInput = z.output<typeof transitionSchema>

export const trackingSchema = z.strictObject({
  trackingCode,
  carrier: z.enum(CARRIER_CODES).optional(),
  version: z.number().int().min(0),
})

export type TrackingInput = z.output<typeof trackingSchema>

export const refundParamsSchema = orderCodeParamsSchema.extend({
  paymentId: z.uuid('Mã giao dịch không hợp lệ'),
})

/** FR-PAY-09: kết quả nhân viên đọc được ở cổng; đã thu thì phải có mã giao dịch để hoàn sau này. */
export const paymentReviewSchema = z.discriminatedUnion('charged', [
  z.strictObject({
    charged: z.literal(true),
    transactionNo: z
      .string()
      .trim()
      .regex(/^\d{1,15}$/, 'Nhập mã giao dịch VNPay, chỉ gồm chữ số'),
  }),
  z.strictObject({ charged: z.literal(false) }),
])

export type PaymentReviewInput = z.output<typeof paymentReviewSchema>
