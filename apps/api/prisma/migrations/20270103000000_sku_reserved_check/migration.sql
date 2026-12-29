-- INF-56, BR-31: chép lại số đã giữ rồi chặn số âm. Khoá `skus` trước để không đơn nào chen giữa
-- hai câu; bảng nhỏ nên khoá rất ngắn
LOCK TABLE "skus" IN EXCLUSIVE MODE;

UPDATE "skus" s SET "reserved" = coalesce(held.quantity, 0)
FROM "skus" all_skus
LEFT JOIN (
  SELECT i."sku_id", sum(i."quantity")::int AS quantity
  FROM "order_items" i JOIN "orders" o ON o."id" = i."order_id"
  WHERE o."status" IN ('PENDING', 'CONFIRMED')
  GROUP BY i."sku_id"
) held ON held."sku_id" = all_skus."id"
WHERE s."id" = all_skus."id" AND s."reserved" <> coalesce(held.quantity, 0);

ALTER TABLE "skus" ADD CONSTRAINT "skus_reserved_non_negative" CHECK ("reserved" >= 0);
