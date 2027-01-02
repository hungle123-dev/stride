import type { RouteDocs } from '../../../shared/http/openapi.ts'
import {
  adminOrderListQuerySchema,
  paymentReviewSchema,
  refundParamsSchema,
  trackingSchema,
  transitionSchema,
} from './order-admin.schema.ts'
import {
  cancelOrderSchema,
  checkoutQuoteSchema,
  dropOrderParamsSchema,
  dropOrderSchema,
  orderCodeParamsSchema,
  orderHeadersSchema,
  orderListQuerySchema,
  placeOrderSchema,
} from './order.schema.ts'
import { vnpayIpnQuerySchema } from './payment.schema.ts'
import {
  createPromoCodeSchema,
  promoCodeIdParamsSchema,
  promoCodeListQuerySchema,
  updatePromoCodeSchema,
} from './promo-code-admin.schema.ts'
import {
  returnIdSchema,
  returnListQuerySchema,
  returnRequestSchema,
  returnTransitionSchema,
} from './return.schema.ts'

export const orderDocs: RouteDocs = {
  'get /admin/orders': { query: adminOrderListQuerySchema },
  'get /admin/orders/:code': { params: orderCodeParamsSchema },
  'post /admin/orders/:code/transitions': { params: orderCodeParamsSchema, body: transitionSchema },
  'patch /admin/orders/:code/tracking': { params: orderCodeParamsSchema, body: trackingSchema },
  'post /admin/orders/:code/payments/:paymentId/refund': { params: refundParamsSchema },
  'post /admin/orders/:code/payments/:paymentId/review': {
    params: refundParamsSchema,
    body: paymentReviewSchema,
  },
  'get /admin/payment-reconciliations': {},
  'get /admin/promo-codes': { query: promoCodeListQuerySchema },
  'post /admin/promo-codes': { body: createPromoCodeSchema },
  'patch /admin/promo-codes/:id': { params: promoCodeIdParamsSchema, body: updatePromoCodeSchema },
  'get /admin/returns': { query: returnListQuerySchema },
  'post /admin/returns/:id/transitions': { params: returnIdSchema, body: returnTransitionSchema },
  'post /drops/:id/orders': {
    params: dropOrderParamsSchema,
    headers: orderHeadersSchema,
    body: dropOrderSchema,
  },
  'post /checkout/quote': { body: checkoutQuoteSchema },
  'post /orders': { headers: orderHeadersSchema, body: placeOrderSchema },
  'get /orders': { query: orderListQuerySchema },
  'get /orders/:code': { params: orderCodeParamsSchema },
  'post /orders/:code/cancellation': { params: orderCodeParamsSchema, body: cancelOrderSchema },
  'post /orders/:code/payments': { params: orderCodeParamsSchema },
  'get /orders/:code/returns': { params: orderCodeParamsSchema },
  'post /orders/:code/returns': { params: orderCodeParamsSchema, body: returnRequestSchema },
  'get /payments/vnpay/ipn': { query: vnpayIpnQuerySchema },
}
