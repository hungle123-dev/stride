-- ADM-20: tìm đơn theo một phần mã; cùng với index user_id thì OR mã/khách không phải quét cả bảng
CREATE INDEX CONCURRENTLY "orders_code_search_idx" ON "orders" USING GIN ("code" gin_trgm_ops);
