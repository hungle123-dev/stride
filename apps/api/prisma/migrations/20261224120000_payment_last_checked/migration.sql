-- Lần đối soát gần nhất (FR-PAY-06): để xoay vòng giao dịch và hỏi thưa dần giao dịch đã hết hạn
ALTER TABLE "payments" ADD COLUMN "last_checked_at" TIMESTAMPTZ;
