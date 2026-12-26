-- Trang quản trị mở danh sách đơn mới nhất, không lọc trạng thái
CREATE INDEX CONCURRENTLY "orders_created_at_id_idx" ON "orders" ("created_at" DESC, "id" DESC);
