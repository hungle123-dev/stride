// Outbox là của đơn hàng (đơn ghi sự kiện cùng transaction); module thông báo chỉ đọc qua đây,
// nên phụ thuộc đi một chiều notification → order
export {
  deleteOutboxDispatchedBefore,
  findOldestPendingOutboxCreatedAt,
  lockPendingOutboxEvents,
  updateOutboxDispatchedAt,
} from '../repositories/outbox.repository.ts'
