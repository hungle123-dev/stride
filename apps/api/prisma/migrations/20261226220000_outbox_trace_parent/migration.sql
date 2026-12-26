-- INF-44: trace của request ghi sự kiện, để worker nối tiếp; NULL khi không trace
ALTER TABLE "outbox_events" ADD COLUMN "trace_parent" TEXT;
