-- ORD-17: số lượt mỗi khách được dùng một mã; NULL là không giới hạn
ALTER TABLE "promo_codes" ADD COLUMN "per_user_limit" INTEGER;
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_per_user_limit_positive" CHECK ("per_user_limit" > 0);
