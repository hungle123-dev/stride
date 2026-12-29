CREATE INDEX CONCURRENTLY "orders_delivered_at_idx" ON "orders" ("delivered_at") INCLUDE ("id", "subtotal", "discount") WHERE "delivered_at" IS NOT NULL;
