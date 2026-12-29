-- CONCURRENTLY không chạy được trong transaction nên mỗi file chỉ có một câu
CREATE UNIQUE INDEX CONCURRENTLY "order_items_order_id_sku_id_key" ON "order_items"("order_id", "sku_id");
