-- INF-56, BR-31: số đã giữ. `stock` vẫn nghĩa là "bán được" nên bản đang chạy không bị ảnh hưởng.
-- Ràng buộc reserved >= 0 thêm ở lần sau, khi số đã khớp: bản cũ còn chạy lúc deploy không ghi cột này
ALTER TABLE "skus" ADD COLUMN "reserved" INTEGER NOT NULL DEFAULT 0;

UPDATE "skus" s SET "reserved" = held.quantity
FROM (
  SELECT i."sku_id", sum(i."quantity")::int AS quantity
  FROM "order_items" i JOIN "orders" o ON o."id" = i."order_id"
  WHERE o."status" IN ('PENDING', 'CONFIRMED')
  GROUP BY i."sku_id"
) held
WHERE held."sku_id" = s."id";
