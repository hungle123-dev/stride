-- INF-57, FR-AUTH-16: xác thực hai lớp cho nhân viên. Chỉ thêm cột và bảng nên bản cũ vẫn chạy
ALTER TABLE "users"
  ADD COLUMN "totp_secret" TEXT,
  ADD COLUMN "totp_enabled_at" TIMESTAMPTZ(6),
  ADD COLUMN "totp_last_step" INTEGER;

CREATE TABLE "recovery_codes" (
  "user_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "code_hash" TEXT NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  CONSTRAINT "recovery_codes_pkey" PRIMARY KEY ("user_id", "code_hash")
);
