-- PAY-10, FR-PAY-08: kết quả đối soát từng ngày. Bảng mới nên bản đang chạy không bị ảnh hưởng
CREATE TABLE "payment_reconciliations" (
  "day" DATE PRIMARY KEY,
  "checked" INTEGER NOT NULL,
  "gateway_checked" BOOLEAN NOT NULL,
  "mismatches" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);
