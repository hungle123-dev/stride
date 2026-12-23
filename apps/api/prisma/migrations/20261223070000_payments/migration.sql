-- CreateEnum
CREATE TYPE "payment_transaction_status" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'EXPIRED');

-- AlterEnum
ALTER TYPE "payment_method" ADD VALUE 'ONLINE';

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "payment_transaction_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payments_order_id_idx" ON "payments"("order_id");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Prisma không sinh được hai ràng buộc dưới (04-database mục 3.6)
-- Số tiền là tổng của đơn (ADR-0004); đơn luôn có ít nhất một dòng có giá nên không bao giờ 0
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0);

-- SRS mục 3.2: mỗi đơn tối đa một giao dịch đang chờ; thanh toán lại phải đóng giao dịch cũ trước
CREATE UNIQUE INDEX "payments_one_pending_per_order" ON "payments"("order_id") WHERE "status" = 'PENDING';
