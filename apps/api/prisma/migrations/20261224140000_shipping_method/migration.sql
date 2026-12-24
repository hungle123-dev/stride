-- ORD-12: cách giao của đơn (BR-23). Cột có mặc định nên bản API cũ vẫn ghi đơn được trong lúc deploy.
CREATE TYPE "shipping_method" AS ENUM ('STANDARD', 'EXPRESS');

ALTER TABLE "orders" ADD COLUMN "shipping_method" "shipping_method" NOT NULL DEFAULT 'STANDARD';
