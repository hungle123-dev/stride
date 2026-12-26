-- Đơn giao trong kỳ (BR-25, BR-26): doanh thu và bán chạy
CREATE INDEX CONCURRENTLY "order_status_history_delivered_idx" ON "order_status_history" ("created_at") INCLUDE ("order_id") WHERE "to_status" = 'DELIVERED';
