-- CreateEnum
CREATE TYPE "outbox_event_type" AS ENUM ('ORDER_PLACED', 'ORDER_STATUS_CHANGED');

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL,
    "type" "outbox_event_type" NOT NULL,
    "order_id" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatched_at" TIMESTAMPTZ,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "outbox_events_order_id_idx" ON "outbox_events"("order_id");

-- AddForeignKey
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Relay chỉ đọc sự kiện chưa chuyển, cũ nhất trước (04-database mục 4). Sự kiện đã chuyển
-- chiếm gần hết bảng nên index một phần giữ nhỏ và không phải quét chúng.
CREATE INDEX "outbox_events_pending_idx" ON "outbox_events" ("created_at") WHERE "dispatched_at" IS NULL;

ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_payload_object" CHECK (jsonb_typeof("payload") = 'object');
