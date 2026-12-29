-- Dừng sớm với lời nhắn rõ nếu đã có đơn lặp size, trước khi tạo chỉ mục unique
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM order_items GROUP BY order_id, sku_id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'order_items có đơn lặp một size: gộp các dòng đó rồi deploy lại';
  END IF;
END $$;
