CREATE INDEX CONCURRENTLY "payments_held_idx" ON "payments" ("order_id") WHERE "status" = 'SUCCEEDED' AND "refunded_at" IS NULL;
