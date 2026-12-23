-- AlterEnum
ALTER TYPE "outbox_event_type" ADD VALUE 'PAYMENT_SUCCEEDED';

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "gateway_transaction_no" TEXT;
