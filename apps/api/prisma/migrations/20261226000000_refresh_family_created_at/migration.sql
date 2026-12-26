-- Phiên có hạn tuyệt đối tính từ lúc đăng nhập. Dòng cũ tính từ lúc migrate; bản API cũ không
-- ghi cột này nên cần DEFAULT.
ALTER TABLE "refresh_tokens"
  ADD COLUMN "family_created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
