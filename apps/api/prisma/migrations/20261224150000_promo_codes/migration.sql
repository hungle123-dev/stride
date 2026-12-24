-- ORD-13: mã giảm giá (BR-24). Cột mới có mặc định và CHECK tổng tiền chỉ nới thêm `discount`,
-- nên bản API cũ (luôn giảm 0) vẫn ghi đơn được trong lúc deploy.
CREATE TABLE "promo_codes" (
  "id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "percent" INTEGER NOT NULL,
  "max_uses" INTEGER NOT NULL,
  "used_count" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "promo_codes_code_key" ON "promo_codes"("code");

ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_code_format" CHECK ("code" ~ '^[A-Z0-9]{3,20}$');
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_percent_range" CHECK ("percent" BETWEEN 1 AND 90);
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_uses" CHECK ("max_uses" >= 1 AND "used_count" >= 0);

ALTER TABLE "orders"
  ADD COLUMN "promo_code" TEXT,
  ADD COLUMN "discount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "orders" DROP CONSTRAINT "orders_total_sum";
ALTER TABLE "orders" ADD CONSTRAINT "orders_total_sum" CHECK ("total" = "subtotal" - "discount" + "shipping_fee");
ALTER TABLE "orders" ADD CONSTRAINT "orders_discount_range" CHECK ("discount" >= 0 AND "discount" <= "subtotal");
