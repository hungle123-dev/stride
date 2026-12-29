-- INF-50: hai cột không còn ai đọc (bản trước đã bỏ khỏi Prisma schema và đã chạy ổn)
ALTER TABLE "users" DROP COLUMN "phone";
ALTER TABLE "carts" DROP COLUMN "last_merge_id";
