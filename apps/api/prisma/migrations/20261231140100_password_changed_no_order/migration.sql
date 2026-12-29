-- Sự kiện không thuộc đơn nào; giá trị enum mới chỉ dùng được sau khi migration trước đã commit
ALTER TABLE "outbox_events" DROP CONSTRAINT "outbox_events_order_id_check";
ALTER TABLE "outbox_events" ADD CONSTRAINT "outbox_events_order_id_check"
  CHECK ("order_id" IS NOT NULL OR "type" IN ('EMAIL_LINK_REQUESTED', 'STOCK_ALERT_DUE', 'PASSWORD_CHANGED'));
