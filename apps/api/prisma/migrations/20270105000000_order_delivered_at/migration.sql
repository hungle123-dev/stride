-- INF-58, BR-25: lúc giao nằm ngay trên đơn, để báo cáo doanh thu không phải nối lịch sử.
-- Trigger ghi nên bản cũ còn chạy lúc deploy, seed hay sửa tay đều không lọt. DELIVERED là trạng
-- thái cuối nên giá trị này không bao giờ phải xoá
ALTER TABLE "orders" ADD COLUMN "delivered_at" TIMESTAMPTZ(6);

CREATE FUNCTION set_order_delivered_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE orders SET delivered_at = NEW.created_at WHERE id = NEW.order_id;
  RETURN NULL;
END
$$;

CREATE TRIGGER "order_status_history_delivered_at"
  AFTER INSERT ON "order_status_history"
  FOR EACH ROW WHEN (NEW.to_status = 'DELIVERED')
  EXECUTE FUNCTION set_order_delivered_at();

UPDATE "orders" o SET "delivered_at" = h."created_at"
FROM "order_status_history" h
WHERE h."order_id" = o."id" AND h."to_status" = 'DELIVERED' AND o."status" = 'DELIVERED';
