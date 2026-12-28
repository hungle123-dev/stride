-- INF-70: API và worker dùng vai riêng, chỉ đọc và ghi dữ liệu. Vai chủ (đang chạy câu này) giữ cho
-- migration, sao lưu và psql. Mật khẩu không nằm trong repo: service `app-role` của
-- compose.prod.yaml đặt mỗi lần deploy.

-- Vai thuộc cả cụm database, nên database khác trong cụm có thể đã tạo rồi
DO $$
BEGIN
  CREATE ROLE stride_app NOLOGIN;
EXCEPTION
  WHEN duplicate_object OR unique_violation THEN NULL;
END
$$;

GRANT USAGE ON SCHEMA public TO stride_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO stride_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO stride_app;
-- Bảng, sequence do các migration sau tạo cũng được cấp
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO stride_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO stride_app;

-- Nhật ký chỉ ghi thêm (trigger đã chặn; thu quyền để vai của app không tới được trigger), còn
-- lịch sử migration thì app không cần
REVOKE UPDATE, DELETE ON audit_logs, order_status_history FROM stride_app;
REVOKE ALL ON _prisma_migrations FROM stride_app;

-- Từ lần sau, migration không chờ khoá quá 5 giây rồi bắt khách xếp hàng phía sau (08-operations,
-- "Migration hết giờ chờ khoá"). App tự đặt lock_timeout riêng trong kết nối của nó
ALTER ROLE CURRENT_USER SET lock_timeout = '5s';
