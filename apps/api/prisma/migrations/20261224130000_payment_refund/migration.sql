-- BR-27: ghi nhận tiền đã hoàn tay ở cổng, ai ghi và lúc nào
ALTER TABLE "payments"
  ADD COLUMN "refunded_at" TIMESTAMPTZ,
  ADD COLUMN "refunded_by" UUID;
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_refunded_by_fkey" FOREIGN KEY ("refunded_by")
  REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
