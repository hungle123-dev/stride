-- Mọi dòng trả đều lấy sku_id từ order_items (đã có khoá ngoại), nên dữ liệu cũ hợp lệ.
ALTER TABLE "order_return_items" ADD CONSTRAINT "order_return_items_sku_id_fkey"
  FOREIGN KEY ("sku_id") REFERENCES "skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
