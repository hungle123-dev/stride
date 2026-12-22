-- FR-CAT-06: tìm không phân biệt dấu ("giay chay" khớp "Giày chạy").
-- unaccent có sẵn trong gói contrib của PostgreSQL; IF NOT EXISTS để chạy lại an toàn.
CREATE EXTENSION IF NOT EXISTS unaccent;
