ALTER TABLE "order_returns"
  ADD COLUMN "bank_name" TEXT,
  ADD COLUMN "bank_account" TEXT,
  ADD COLUMN "bank_holder" TEXT;

ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_bank_check"
  CHECK (num_nulls("bank_name", "bank_account", "bank_holder") IN (0, 3));
