-- INF-45: thống kê câu SQL tốn thời gian. View chỉ đọc được khi PostgreSQL nạp thư viện
-- (shared_preload_libraries trong compose.prod.yaml); nơi khác extension nằm yên.
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
