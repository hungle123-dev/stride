// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { orderAdminRouter } from './http/order-admin.routes.ts'
export { orderRouter } from './http/order.routes.ts'
export { paymentRouter } from './http/payment.routes.ts'
export {
  expireOverdueOrdersJob,
  reconcileDaysJob,
  reconcilePaymentsJob,
} from './jobs/payment.job.ts'
export { purgeBankAccountsJob } from './jobs/return.job.ts'
export { type OrderDetail, toOrderDetail } from './models/order-detail.ts'
export type { OrderStatus } from './models/order-status.ts'
export type { OrderEvent, StoredOrderEvent } from './models/outbox-event.ts'
// Worker email đọc lại đơn lúc gửi (BR-11)
export { findOrderEmailById } from './repositories/order-read.repository.ts'
export { countOrderQueue } from './services/order-admin.service.ts'
export { orderDocs } from './http/order.docs.ts'
