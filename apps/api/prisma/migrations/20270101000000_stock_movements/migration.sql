-- INF-55, BR-30: lịch sử kho. Trigger ghi, nên không đường nào đổi được tồn mà thiếu dòng:
-- kể cả seed, sửa tay, hay bản API cũ còn chạy trong lúc deploy.
CREATE TYPE "stock_reason" AS ENUM
  ('OPENING', 'ORDER_PLACED', 'ORDER_CANCELLED', 'RETURN_RECEIVED', 'STAFF_SET', 'UNKNOWN');

CREATE TABLE "stock_movements" (
  "id" BIGSERIAL PRIMARY KEY,
  "sku_id" UUID NOT NULL REFERENCES "skus" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "delta" INTEGER NOT NULL,
  "stock_after" INTEGER NOT NULL,
  "reason" "stock_reason" NOT NULL,
  "order_id" UUID REFERENCES "orders" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actor_id" UUID REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX "stock_movements_sku_id_idx" ON "stock_movements" ("sku_id");

-- Nhãn do app đặt bằng set_config trong transaction; không có thì là UNKNOWN
CREATE FUNCTION record_stock_movement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  change JSONB := nullif(current_setting('stride.stock_change', true), '')::jsonb;
  previous INTEGER := CASE WHEN TG_OP = 'INSERT' THEN 0 ELSE OLD.stock END;
BEGIN
  IF NEW.stock <> previous THEN
    INSERT INTO stock_movements (sku_id, delta, stock_after, reason, order_id, actor_id)
    VALUES (
      NEW.id, NEW.stock - previous, NEW.stock,
      CASE WHEN TG_OP = 'INSERT' THEN 'OPENING'::stock_reason
           ELSE coalesce(change ->> 'reason', 'UNKNOWN')::stock_reason END,
      (change ->> 'orderId')::uuid,
      (change ->> 'actorId')::uuid
    );
  END IF;
  RETURN NULL;
END
$$;

-- Hoãn tới lúc commit: đặt đơn trừ kho trước khi có mã đơn
CREATE CONSTRAINT TRIGGER "skus_stock_movement"
  AFTER INSERT OR UPDATE OF "stock" ON "skus"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION record_stock_movement();

-- Dòng mở sổ cho hàng đang có. CREATE TRIGGER giữ khoá chặn ghi tới hết migration, nên không
-- đơn nào chen vào giữa hai câu
INSERT INTO "stock_movements" ("sku_id", "delta", "stock_after", "reason")
SELECT "id", "stock", "stock", 'OPENING' FROM "skus" WHERE "stock" <> 0;

REVOKE UPDATE, DELETE ON "stock_movements" FROM stride_app;
