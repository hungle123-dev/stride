-- FR-ADM-01: ẩn một size mà không xoá; cột có mặc định nên bản đang chạy vẫn ghi được
ALTER TABLE "skus" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
