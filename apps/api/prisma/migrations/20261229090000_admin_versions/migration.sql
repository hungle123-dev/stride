-- Khoá lạc quan cho màn sửa của quản trị: lưu bằng bản cũ thì 409 (FR-ADM-01, FR-ADM-11)
ALTER TABLE "products" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "colorways" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "promo_codes" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;
