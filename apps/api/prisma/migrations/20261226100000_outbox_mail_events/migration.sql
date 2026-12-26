-- Email không thuộc đơn nào cũng đi qua outbox. Giá trị enum mới chưa dùng được trong cùng
-- transaction, nên ràng buộc dùng tới chúng nằm ở migration sau.
ALTER TYPE "outbox_event_type" ADD VALUE 'EMAIL_LINK_REQUESTED';
ALTER TYPE "outbox_event_type" ADD VALUE 'STOCK_ALERT_DUE';
