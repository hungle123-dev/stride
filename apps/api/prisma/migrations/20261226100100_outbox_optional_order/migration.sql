ALTER TABLE "outbox_events" ALTER COLUMN "order_id" DROP NOT NULL;

ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_order_id_check"
  CHECK ("order_id" IS NOT NULL OR "type" IN ('EMAIL_LINK_REQUESTED', 'STOCK_ALERT_DUE'));
