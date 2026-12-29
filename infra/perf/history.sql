-- PERF-01: lịch sử bán hàng cho bộ đo, để truy vấn đơn, doanh thu, bán chạy, đánh giá và tìm khách
-- chạy trên lượng dòng như một cửa hàng đã bán lâu. Sinh bằng phép chia, không dùng random(), nên
-- lần nào cũng ra cùng dữ liệu. Chạy sau seed; đã có rồi thì không làm gì.
\set ON_ERROR_STOP on
-- Số đơn: `-v orders=1000000` để đo ở cỡ lớn hơn (đợt tối ưu đọc)
\if :{?orders} \else \set orders 200000 \endif
BEGIN;
SELECT count(*) = 0 AS empty FROM users WHERE email LIKE 'perf-%@stride.local' AND role = 'CUSTOMER' \gset
\if :empty

-- 20.000 khách, cùng mật khẩu với admin của bộ đo để k6 đăng nhập được
INSERT INTO users (id, email, password_hash, full_name, email_verified_at, created_at)
SELECT gen_random_uuid(), 'perf-' || n || '@stride.local', admin.password_hash, 'Khách Đo Tải ' || n,
       now(), now() - (n % 365) * interval '1 day'
FROM generate_series(1, 20000) n, (SELECT password_hash FROM users WHERE role = 'ADMIN' LIMIT 1) admin;

INSERT INTO addresses (id, user_id, recipient_name, phone, province, district, ward, street, is_default)
SELECT gen_random_uuid(), id, full_name, '0912345678', 'Hà Nội', '', 'Phường Cầu Giấy', '1 Đường Đo', true
FROM users WHERE email LIKE 'perf-%@stride.local' AND role = 'CUSTOMER';

CREATE TEMP TABLE buyers AS
SELECT row_number() OVER (ORDER BY email) - 1 AS n, id, full_name FROM users
WHERE email LIKE 'perf-%@stride.local' AND role = 'CUSTOMER';
CREATE UNIQUE INDEX ON buyers (n);

CREATE TEMP TABLE goods AS
SELECT row_number() OVER (ORDER BY s.id) - 1 AS n, s.id AS sku_id, s.size, p.id AS product_id,
       p.name AS product_name, c.name AS colorway_name, c.style_code,
       COALESCE(c.sale_price, c.price) AS price
FROM skus s JOIN colorways c ON c.id = s.colorway_id JOIN products p ON p.id = c.product_id;
CREATE UNIQUE INDEX ON goods (n);

-- 200.000 đơn trải đều một năm: 88% đã giao, 6% huỷ, còn lại đang xử lý
CREATE TEMP TABLE sales AS
SELECT n, gen_random_uuid() AS id, now() - (n % 525600) * interval '1 minute' AS at,
       CASE WHEN n % 100 < 6 THEN 'CANCELLED' WHEN n % 100 < 8 THEN 'PENDING'
            WHEN n % 100 < 10 THEN 'CONFIRMED' WHEN n % 100 < 12 THEN 'SHIPPING'
            ELSE 'DELIVERED' END AS status,
       n % 3 = 0 AS online,
       1 + n % 3 AS quantity
FROM generate_series(0, :orders - 1) n;

INSERT INTO orders (id, code, user_id, status, payment_method, payment_status, subtotal, shipping_fee,
  total, ship_recipient_name, ship_phone, ship_province, ship_district, ship_ward, ship_street,
  idempotency_key, request_hash, cancelled_at, created_at, updated_at)
SELECT s.id,
  'STR-' || to_char(s.at, 'YYMMDD') || '-' || (
    SELECT string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + ((s.n >> (5 * i)) & 31), 1), '')
    FROM generate_series(0, 5) i),
  b.id, s.status::order_status,
  (CASE WHEN s.online THEN 'ONLINE' ELSE 'COD' END)::payment_method,
  (CASE WHEN s.status = 'DELIVERED' OR (s.online AND s.status <> 'CANCELLED') THEN 'PAID'
        ELSE 'UNPAID' END)::payment_status,
  g.price * s.quantity, 0, g.price * s.quantity,
  b.full_name, '0912345678', 'Hà Nội', '', 'Phường Cầu Giấy', '1 Đường Đo',
  'perf-' || s.n, 'perf', CASE WHEN s.status = 'CANCELLED' THEN s.at END, s.at, s.at
FROM sales s
JOIN buyers b ON b.n = s.n % 20000
JOIN goods g ON g.n = (s.n::bigint * 7919) % (SELECT count(*) FROM goods);

INSERT INTO order_items (id, order_id, sku_id, product_name, colorway_name, style_code, size,
  unit_price, quantity, line_total)
SELECT gen_random_uuid(), s.id, g.sku_id, g.product_name, g.colorway_name, g.style_code, g.size,
  g.price, s.quantity, g.price * s.quantity
FROM sales s JOIN goods g ON g.n = (s.n::bigint * 7919) % (SELECT count(*) FROM goods);

INSERT INTO order_status_history (id, order_id, from_status, to_status, created_at)
SELECT gen_random_uuid(), s.id, step.from_status::order_status, step.to_status::order_status,
       s.at + step.after
FROM sales s
CROSS JOIN LATERAL (VALUES
  (NULL, 'PENDING', interval '0'),
  ('PENDING', CASE WHEN s.status = 'CANCELLED' THEN 'CANCELLED' ELSE 'CONFIRMED' END, interval '1 hour'),
  ('CONFIRMED', 'SHIPPING', interval '1 day'),
  ('SHIPPING', 'DELIVERED', interval '3 days')
) AS step(from_status, to_status, after)
WHERE step.to_status = 'PENDING'
   OR (s.status = 'CANCELLED' AND step.to_status = 'CANCELLED')
   OR (s.status = 'CONFIRMED' AND step.to_status = 'CONFIRMED')
   OR (s.status = 'SHIPPING' AND step.to_status IN ('CONFIRMED', 'SHIPPING'))
   OR (s.status = 'DELIVERED' AND step.to_status IN ('CONFIRMED', 'SHIPPING', 'DELIVERED'));

INSERT INTO payments (id, order_id, amount, status, gateway_transaction_no, created_at, updated_at)
SELECT gen_random_uuid(), o.id, o.total,
  (CASE WHEN o.payment_status = 'PAID' THEN 'SUCCEEDED' ELSE 'EXPIRED' END)::payment_transaction_status,
  '1', o.created_at, o.created_at
FROM orders o WHERE o.payment_method = 'ONLINE';

-- 40.000 đánh giá trên 1.000 sản phẩm đầu
CREATE TEMP TABLE reviewed AS
SELECT row_number() OVER (ORDER BY id) - 1 AS n, id FROM products ORDER BY id LIMIT 1000;

INSERT INTO reviews (id, product_id, user_id, rating, comment, created_at, updated_at)
SELECT gen_random_uuid(), p.id, b.id, 1 + (b.n + p.n) % 5, 'Đi êm, đúng size.',
       now() - ((b.n + p.n) % 300) * interval '1 day', now()
FROM reviewed p JOIN buyers b ON b.n % 500 = p.n % 500 AND b.n < 20000;

UPDATE products p SET rating_count = r.count, rating_sum = r.sum
FROM (SELECT product_id, count(*) AS count, sum(rating) AS sum FROM reviews GROUP BY 1) r
WHERE r.product_id = p.id;

-- Đủ hàng để các lượt đặt của k6 không dừng vì hết kho
UPDATE skus SET stock = 100000 WHERE stock > 0;

-- Đơn sinh thẳng bằng SQL không đi qua app, nên tự giữ hàng cho đơn chưa xuất kho (BR-31)
UPDATE skus s SET reserved = held.quantity
FROM (SELECT i.sku_id, sum(i.quantity)::int AS quantity FROM order_items i
      JOIN orders o ON o.id = i.order_id WHERE o.status IN ('PENDING', 'CONFIRMED')
      GROUP BY i.sku_id) held
WHERE held.sku_id = s.id;
\endif
COMMIT;
ANALYZE;
SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM orders) AS orders,
       (SELECT count(*) FROM order_items) AS items, (SELECT count(*) FROM reviews) AS reviews,
       (SELECT count(*) FROM skus) AS skus;
