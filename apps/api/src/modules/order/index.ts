// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { orderAdminRouter } from './http/order-admin.routes.ts'
export { orderRouter } from './http/order.routes.ts'
export { paymentRouter } from './http/payment.routes.ts'
export { expireOverdueOrdersJob, reconcilePaymentsJob } from './jobs/payment.job.ts'
export { type OrderDetail, toOrderDetail } from './models/order-detail.ts'
export type { OrderStatus } from './models/order-status.ts'
export type { OrderEvent, StoredOrderEvent } from './models/outbox-event.ts'
export {
  deleteOutboxDispatchedBefore,
  findOldestPendingOutboxCreatedAt,
  lockPendingOutboxEvents,
  updateOutboxDispatchedAt,
} from './services/order-event.service.ts'
export { findOrderEmailById } from './services/order.service.ts'
export { countOrderQueue } from './services/order-admin.service.ts'
