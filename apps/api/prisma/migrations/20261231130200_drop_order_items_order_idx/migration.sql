-- Chỉ mục unique (order_id, sku_id) đã phục vụ tìm theo order_id
DROP INDEX CONCURRENTLY "order_items_order_id_idx";
