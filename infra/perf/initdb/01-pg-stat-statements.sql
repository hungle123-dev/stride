-- PERF-01: thống kê từng câu truy vấn để tìm chỗ nghẽn (docs/08-operations.md, "Khung bảo trì để đo tải").
-- Chỉ chạy khi volume của database đo còn trống; thư viện đã nạp qua shared_preload_libraries.
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
