# 11. Nhật ký hiệu năng

| Trạng thái | Cập nhật | Liên quan |
|---|---|---|
| Đang ghi | 2027-01-01 | [02. SRS](02-srs.md) NFR-01, NFR-07, NFR-14, NFR-15 |

Mỗi thành phần hạ tầng thêm vào để tăng hiệu năng phải có một mục ở đây: chỗ nghẽn đo được trước, thay đổi, số đo sau. Một thử nghiệm không giúp được gì cũng ghi lại, kèm lý do bỏ. Cách chạy k6 và bảng số đo NFR-01 nằm ở [08. Vận hành](08-operations.md), mục "Đo tải".

## Cách ghi một mục

| Phần | Ghi gì |
|---|---|
| Câu hỏi | Ví dụ: "Thêm index cho bộ lọc size có hạ p95 của `GET /products` không?" |
| Môi trường | Máy, cấu hình Docker Compose, seed, commit |
| Kịch bản | Tệp k6, số người dùng ảo, thời lượng |
| Trước | p95, p99, lỗi, request/s, điểm gãy; chỗ nghẽn và bằng chứng (`EXPLAIN ANALYZE`, `pg_stat_statements`, CPU từng container, metrics) |
| Thay đổi | PR, ADR |
| Sau | Cùng các số như phần "Trước", cùng kịch bản |
| Kết luận | Giữ hay bỏ; giới hạn mới nằm ở đâu |

Số đo trên máy dev dùng để so trước và sau trong cùng một máy, không phải số tuyệt đối: máy dev còn chạy việc khác và có ít RAM trống.

Kết quả nguyên văn của công cụ nằm trong các khối "Số thô" bên dưới và ở [thư mục số đo thô](so-do-tho/README.md). Không phải mục nào cũng còn số thô.

## Các mục

| Ngày | Story | Câu hỏi | Trước | Sau | Kết luận |
|---|---|---|---|---|---|
| 2026-12-22 | M1 (sơ bộ) | `GET /products` có đạt NFR-01 không? | p95 95 ms, p99 118 ms ở 20 người dùng, `tsx watch` | | Đạt ở mức sơ bộ; chưa đo seed lớn bằng bản build, chưa tìm điểm gãy |
| 2026-12-24 | PERF-07 | Ảnh chính trang chi tiết (phần tử LCP) chờ ở đâu, và rút được bao nhiêu? | Job `perf` trên `main`: trung vị LCP 2,31–2,40 s ở 10 lần chạy gần nhất; máy dev 2,44 s. Chuỗi chờ: HTML → JS chính 131 kB → chạy JS → `GET /products/{slug}` → render → ảnh (Lighthouse "Request is discoverable in initial document": không) | Máy dev, cùng Lighthouse mobile 4G giả lập: 2,20 s. `public/early-product.js` gọi API ngay khi HTML về và chèn `preload` cho ảnh chính; JS chính dùng lại response nên API vẫn chỉ bị gọi một lần. Chỉ gọi API sớm mà không preload ảnh: 2,41 s, nên phần lợi chủ yếu từ preload | Giữ. Số của job `perf` sau khi gộp ghi vào issue; xanh 10 lần liên tiếp thì thêm `perf` vào ruleset |
| 2026-12-26 | PERF-01 (mốc gốc, máy dev) | Khách thật (xem, lọc, đăng nhập, đặt đơn) và một nhân viên quản trị thì gãy ở đâu khi đã có lịch sử bán? | [Bảng bên dưới](#mốc-gốc-2026-12-26) | | Gãy ở 120 người dùng, trần khoảng 270 request/s; PostgreSQL và API cùng ăn hết 2 nhân |
| 2026-12-26 | PERF-02 (index) | Index nào đáng thêm cho các câu chậm ở mốc gốc? | [Bảng bên dưới](#index-2026-12-26) | Thêm hai index | Danh sách đơn 66 ms còn 0,1 ms; hai câu tổng quan nhanh hơn 20%; điểm gãy không đổi |
| 2026-12-26 | PERF-02 (facets) | Một request bộ lọc chạy 8 câu đếm cùng lúc, chiếm cả pool 10 kết nối | 20 request cùng lúc: p50 278 ms, 70 request/s | Gộp thành một câu, quét phối màu một lần | p50 219 ms, 86 request/s; một request dùng 3 kết nối |
| 2026-12-26 | PERF-03 (cache) | Mọi khách hỏi cùng vài câu danh mục, database phải tính lại mỗi lần | Gãy ở 120 người dùng, khoảng 270 request/s | Cache danh mục trên Redis riêng (ADR-0023) | 200 người dùng vẫn đạt, trần khoảng 540 request/s |
| 2026-12-26 | PERF-04 (hai bản API) | API chạm trần một nhân CPU; thêm bản thứ hai trên cùng 2 nhân có lợi không? | 200 người dùng đạt, trần khoảng 540 request/s | Chạy `api` hai bản sau Nginx | Không thêm: 200 người dùng p95 639 ms (một bản: 195 ms), trần vẫn khoảng 500–575 request/s |
| 2026-12-26 | PERF-06 (pooler) | Có cần pooler trước PostgreSQL không? | API 10 kết nối, worker 10, `max_connections` 100; ở trần tải PostgreSQL dùng 39% một nhân | Không thêm | Một bản API không tới gần giới hạn kết nối; xem lại khi chạy nhiều bản hay nhiều worker |
| 2026-12-26 | DROP-03 (mở bán) | 1.000 người cùng bấm mua 100 đôi: có đúng 100 đơn, không lỗi, và người đang xem hàng có bị chậm không? | [Bảng bên dưới](#mở-bán-2026-12-26) | Ba thay đổi | Đúng 100 đơn, 0 lỗi 5xx; p99 của người xem từ khoảng 4 s còn dưới 1,5 s. Không thêm hàng đợi Redis |
| 2026-12-27 | PERF-09 (đăng nhập, máy dev) | Băm mật khẩu tốn CPU: nhiều người đăng nhập cùng lúc có kéo chậm người đang xem không? | [Bảng bên dưới](#đăng-nhập-dồn-dập-2026-12-27); quá tải trả 500 | Quá tải ở mọi API trả 503 kèm `Retry-After` | 60 lượt mỗi giây vẫn êm, 80 thì cả shop chậm; đo trên VPS sẽ ghi sau |
| 2026-12-27 | PERF-09 (VPS) | VPS thật chịu được bao nhiêu, và có gì máy dev không thấy? | [Bảng bên dưới](#trên-vps-2026-12-27) | `worker_rlimit_nofile` 8.192 cho Nginx | 160 người dùng đạt, gãy ở 200, trần khoảng 464 request/s; 1.000 người mua không còn 500 |

## Mốc gốc 2026-12-26

**Môi trường.** `compose.perf.yaml` trên máy dev, image build từ `main`; PostgreSQL, Redis, API, Nginx ghim vào 2 nhân (`cpuset`), k6 chạy ở nhân khác. Seed lớn cộng `infra/perf/history.sql`: 20.000 khách, 200.000 đơn, 26.680 đánh giá, 26.103 SKU. Không chạy worker. Kịch bản `apps/api/perf/browse-k6.js`, mỗi bậc 45 giây.

| Người dùng | request/s | p95 | p99 | Lỗi |
|---|---|---|---|---|
| 10 | 29 | 32 ms | 96 ms | 0% |
| 20 | 57 | 33 ms | 83 ms | 0% |
| 40 | 114 | 41 ms | 147 ms | 0% |
| 80 | 216 | 156 ms | 381 ms | 0% |
| 120 | 265 | 407 ms | 780 ms | 0% |
| 160 | 271 | 772 ms | 1076 ms | 0% |
| 200 | 265 | 1305 ms | 1574 ms | 0% |

**Câu tốn nhất** (`pg_stat_statements`, tổng thời gian trong lần đo):

| Câu | Lần gọi | Trung bình | Tổng |
|---|---|---|---|
| Đếm theo size cho bộ lọc (ba dạng) | 1.294 | 25–50 ms | 57 s |
| Doanh thu theo ngày (trang tổng quan) | 51 | 354 ms | 18 s |
| Bán chạy trong kỳ (trang tổng quan) | 51 | 336 ms | 17 s |
| Danh sách sản phẩm (xếp hạng phối màu) | hơn 6.000 | 4–9 ms | 42 s |
| Tìm khách theo tên, email | 204 | 51 ms | 10 s |
| Đơn bị thu hai lần | 51 | 168 ms | 9 s |

Ba dòng đếm theo size trong số thô (654, 330, 310 lần gọi) được gộp thành một dòng ở bảng trên; danh sách sản phẩm cũng vậy.

<details>
<summary>Số thô: k6 và pg_stat_statements của mốc gốc</summary>

k6, in ra bởi `browse-k6.js`:

```text
  VU   thông lượng      p95          p99          lỗi
  10      29 req/s  p95    32 ms  p99    96 ms  lỗi 0.00%  đạt
  20      57 req/s  p95    33 ms  p99    83 ms  lỗi 0.00%  đạt
  40     114 req/s  p95    41 ms  p99   147 ms  lỗi 0.00%  đạt
  80     216 req/s  p95   156 ms  p99   381 ms  lỗi 0.00%  đạt
 120     265 req/s  p95   407 ms  p99   780 ms  lỗi 0.00%  KHÔNG ĐẠT
 160     271 req/s  p95   772 ms  p99  1076 ms  lỗi 0.00%  KHÔNG ĐẠT
 200     265 req/s  p95  1305 ms  p99  1574 ms  lỗi 0.00%  KHÔNG ĐẠT
time="2026-12-26T03:27:26Z" level=error msg="thresholds on metrics 'http_req_duration{scenario:vus_120}, http_req_duration{scenario:vus_160}, http_req_duration{scenario:vus_200}' have been crossed"
```

`pg_stat_statements`, sắp theo tổng thời gian:

```text
 calls | mean_ms | total_ms |                                                                                    left
-------+---------+----------+----------------------------------------------------------------------------------------------------------------------------------------------------------------------------
   654 |    50.2 |    32821 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_id JOIN skus k ON k.colorway_id = c.id AND k.stock > $1 WHER
    51 |   353.7 |    18040 | SELECT to_char(h.created_at AT TIME ZONE $2, $3) AS date, sum(o.subtotal - o.discount - (SELECT coalesce(sum(r.refund_amount), $4) FROM order_returns r WHERE r.order_id =
    51 |   335.7 |    17119 | WITH sold AS ( SELECT c.product_id, sum(oi.quantity)::int AS quantity FROM (SELECT o.id FROM order_status_history h JOIN orders o ON o.id = h.order_id AND o.status = $3 W
   330 |    48.7 |    16066 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_id JOIN skus k ON k.colorway_id = c.id AND k.stock > $2 WHER
  2110 |     6.7 |    14157 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id) AS position FROM colorways c JOIN products p ON p.id =
   204 |    51.3 |    10459 | SELECT id FROM users WHERE (unaccent(lower(full_name)) LIKE $3 || unaccent(lower($1)) || $4 OR unaccent(lower(email::text)) LIKE $5 || unaccent(lower($2)) || $6)
  1081 |     8.2 |     8813 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id) AS position FROM colorways c JOIN products p ON p.id =
    51 |   167.8 |     8560 | SELECT "public"."payments"."order_id" FROM "public"."payments" WHERE ("public"."payments"."status" = CAST($1::text AS "public"."payment_transaction_status") AND "public".
   310 |    25.2 |     7805 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_id JOIN skus k ON k.colorway_id = c.id AND k.stock > $2 WHER
  1101 |     6.3 |     6989 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id) AS position FROM colorways c JOIN products p ON p.id =
  1150 |     5.7 |     6592 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id) AS position FROM colorways c JOIN products p ON p.id =
    51 |   100.8 |     5139 | SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."orders"."id" FROM "public"."orders" WHERE (("public"."orders"."status" = CAST($1::text AS "public"."order_status")
    51 |   100.6 |     5131 | SELECT "public"."orders"."id", "public"."orders"."code", "public"."orders"."status"::text, "public"."orders"."payment_method"::text, "public"."orders"."payment_status"::t
  1092 |     4.4 |     4783 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id) AS position FROM colorways c JOIN products p ON p.id =
(14 rows)
```

</details>

## Index 2026-12-26

Đo bằng `EXPLAIN (ANALYZE)` trên dữ liệu của mốc gốc, một nhân CPU (`max_parallel_workers_per_gather = 0`), lấy lần chạy thứ ba.

| Câu | Trước | Sau | Kết luận |
|---|---|---|---|
| Danh sách đơn mới nhất (20 dòng) | 66 ms | 0,1 ms | Thêm `orders (created_at DESC, id DESC)` |
| Doanh thu theo ngày, 30 ngày | 183 ms | 147 ms | Thêm index một phần trên `order_status_history` (7 MB) |
| Bán chạy, 30 ngày | 163 ms | 127 ms | Cùng index trên |
| Đơn bị thu hai lần | 28 ms | 27 ms | Không thêm: planner vẫn đọc cả bảng `payments` |
| Đếm theo size | 25 ms | | Không index nào giúp: phải đếm mọi size còn hàng; xử lý bằng gộp truy vấn và cache |
| Tìm khách theo tên | 26 ms | | Chưa thêm `pg_trgm`: 20.000 khách quét tuần tự vẫn nhanh |

Khi cho PostgreSQL chạy song song, như cấu hình mặc định, mức lợi khác đi: doanh thu theo ngày 122 → 111 ms (9%), bán chạy 120 → 88 ms (26%).

<details>
<summary>Số thô: thời gian chạy trước và sau khi có index</summary>

Một nhân CPU, lượt thứ ba, đơn vị ms. Đây là số trong bảng trên. `daily-sales` là doanh thu theo ngày, `best` là bán chạy, `users` là tìm khách:

```text
no index: daily-sales 182.824; double-charged 27.718; facet-size 24.911; users 25.653; best 163.031;
history index: daily-sales 147.321; double-charged 27.391; facet-size 28.563; users 23.577; best 126.971;
 pg_size_pretty | pg_size_pretty
----------------+----------------
 6984 kB        | 55 MB
(1 row)
```

Danh sách đơn (`admin-list`):

```text
no index: admin-list 66.038; admin-count-30d 6.756; placements-30d 33.283;
index: admin-list 0.112; admin-count-30d 5.803; placements-30d 39.197;
```

Được chạy song song, có index rồi không có index:

```text
== with
daily-sales 111.003
double-charged 28.625
facet-size 24.489
users 25.726
best 88.048
== without
daily-sales 121.913
double-charged 25.128
facet-size 23.459
users 27.598
best 119.591
```

</details>

<details>
<summary>Số thô: EXPLAIN ANALYZE</summary>

Trước khi thêm index, được chạy song song:

```text
### daily-sales
                                                                              QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------------------
 GroupAggregate  (cost=21570.66..27132.69 rows=34447 width=48) (actual time=236.955..281.644 rows=34 loops=1)
   Group Key: (to_char((h.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'::text), 'YYYY-MM-DD'::text))
   Buffers: shared hit=4959 read=8335
   ->  Gather Merge  (cost=21570.66..25582.58 rows=34447 width=56) (actual time=235.952..249.146 rows=41986 loops=1)
         Workers Planned: 2
         Workers Launched: 2
         Buffers: shared hit=4959 read=8335
         ->  Sort  (cost=20570.63..20606.51 rows=14353 width=56) (actual time=229.370..230.155 rows=13995 loops=3)
               Sort Key: (to_char((h.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'::text), 'YYYY-MM-DD'::text))
               Sort Method: quicksort  Memory: 1681kB
               Buffers: shared hit=4959 read=8335
               Worker 0:  Sort Method: quicksort  Memory: 955kB
               Worker 1:  Sort Method: quicksort  Memory: 1198kB
               ->  Parallel Hash Join  (cost=11950.16..19579.62 rows=14353 width=56) (actual time=101.577..223.517 rows=13995 loops=3)
                     Hash Cond: (o.id = h.order_id)
                     Buffers: shared hit=4885 read=8335
                     ->  Parallel Seq Scan on orders o  (cost=0.00..7130.81 rows=73418 width=24) (actual time=0.087..86.316 rows=58667 loops=3)
                           Filter: (status = 'DELIVERED'::order_status)
                           Rows Removed by Filter: 8155
                           Buffers: shared hit=4583 read=1502
                     ->  Parallel Hash  (cost=11745.71..11745.71 rows=16356 width=24) (actual time=100.176..100.177 rows=13995 loops=3)
                           Buckets: 65536  Batches: 1  Memory Usage: 2880kB
                           Buffers: shared hit=206 read=6833
                           ->  Parallel Seq Scan on order_status_history h  (cost=0.00..11745.71 rows=16356 width=24) (actual time=48.814..96.446 rows=13995 loops=3)
                                 Filter: ((created_at >= '2026-11-26 00:00:00+00'::timestamp with time zone) AND (to_status = 'DELIVERED'::order_status))
                                 Rows Removed by Filter: 236827
                                 Buffers: shared hit=206 read=6833
   SubPlan 1
     ->  Aggregate  (cost=0.00..0.01 rows=1 width=8) (actual time=0.000..0.000 rows=1 loops=41986)
           ->  Seq Scan on order_returns r  (cost=0.00..0.00 rows=1 width=4) (actual time=0.000..0.000 rows=0 loops=41986)
                 Filter: ((order_id = o.id) AND (status = 'REFUNDED'::return_status))
 Planning:
   Buffers: shared hit=428
 Planning Time: 4.977 ms
 Execution Time: 282.155 ms
(35 rows)

### double-charged
                                                     QUERY PLAN
---------------------------------------------------------------------------------------------------------------------
 HashAggregate  (cost=1971.05..2755.34 rows=20914 width=16) (actual time=34.205..34.207 rows=0 loops=1)
   Group Key: order_id
   Filter: (count(order_id) > 1)
   Batches: 1  Memory Usage: 7185kB
   Rows Removed by Filter: 62667
   Buffers: shared hit=824
   ->  Seq Scan on payments  (cost=0.00..1657.34 rows=62743 width=16) (actual time=0.027..13.305 rows=62667 loops=1)
         Filter: ((refunded_at IS NULL) AND (status = 'SUCCEEDED'::payment_transaction_status))
         Rows Removed by Filter: 4000
         Buffers: shared hit=824
 Planning:
   Buffers: shared hit=54
 Planning Time: 0.685 ms
 Execution Time: 35.308 ms
(14 rows)
```

Sau khi thêm hai index thử. Lúc đo chỉ giữ lại các dòng quét bảng và thời gian:

```text
### daily-sales
               ->  Parallel Hash Join  (cost=1419.63..9045.28 rows=13937 width=56) (actual time=9.343..58.826 rows=13995 loops=3)
                     ->  Parallel Seq Scan on orders o  (cost=0.00..7130.81 rows=73418 width=24) (actual time=0.028..27.714 rows=58667 loops=3)
                           ->  Parallel Index Only Scan using tmp_hist on order_status_history h  (cost=0.42..1221.11 rows=15882 width=24) (actual time=0.078..1.155 rows=13995 loops=3)
           ->  Seq Scan on order_returns r  (cost=0.00..0.00 rows=1 width=4) (actual time=0.000..0.000 rows=0 loops=41986)
 Execution Time: 110.194 ms
### double-charged
   ->  Seq Scan on payments  (cost=0.00..1657.34 rows=62718 width=16) (actual time=0.025..5.893 rows=62667 loops=1)
 Execution Time: 26.267 ms
```

</details>

Chạy lại cả 7 bậc: vẫn gãy ở 120 người dùng (259 request/s, p95 495 ms), không lỗi 5xx. Đúng như số đo: hơn nửa thời gian của PostgreSQL là danh mục công khai (đếm facets khoảng 25%, danh sách sản phẩm khoảng 25%), index không giúp được phần đó.

<details>
<summary>Số thô: k6 và pg_stat_statements sau khi có index</summary>

k6:

```text
  10      29 req/s  p95    41 ms  p99    99 ms  lỗi 0.00%  đạt
  20      57 req/s  p95    37 ms  p99    87 ms  lỗi 0.00%  đạt
  40     113 req/s  p95    42 ms  p99   119 ms  lỗi 0.00%  đạt
  80     218 req/s  p95   142 ms  p99   364 ms  lỗi 0.00%  đạt
 120     259 req/s  p95   495 ms  p99   899 ms  lỗi 0.00%  KHÔNG ĐẠT
 160     283 req/s  p95   810 ms  p99  1875 ms  lỗi 0.03%  KHÔNG ĐẠT
 200     296 req/s  p95  1008 ms  p99  1380 ms  lỗi 0.04%  KHÔNG ĐẠT
```

`pg_stat_statements`; số cuối là tổng thời gian của mọi câu, ms:

```text
 calls | mean  | total |                                                      left
-------+-------+-------+----------------------------------------------------------------------------------------------------------------
   678 |  51.7 | 35027 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_
   342 |  46.9 | 16025 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_
    53 | 295.9 | 15683 | SELECT to_char(h.created_at AT TIME ZONE $2, $3) AS date, sum(o.subtotal - o.discount - (SELECT coalesce(sum(r
    53 | 287.9 | 15258 | WITH sold AS ( SELECT c.product_id, sum(oi.quantity)::int AS quantity FROM (SELECT o.id FROM order_status_hist
  2326 |   6.5 | 15213 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC,
    53 | 205.7 | 10900 | SELECT "public"."payments"."order_id" FROM "public"."payments" WHERE ("public"."payments"."status" = CAST($1::
  1087 |   8.3 |  8968 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC,
   323 |  23.1 |  7472 | SELECT k.size AS key, count(DISTINCT c.id)::int AS count FROM colorways c JOIN products p ON p.id = c.product_
  1117 |   5.8 |  6464 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC,
  1075 |   5.1 |  5508 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC,
  1104 |   4.2 |  4686 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.featured_rank ASC NULLS LAST, c.released_at DESC,
  1112 |   3.7 |  4168 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY c.released_at DESC, c.id) AS position FROM colorways
  1115 |   3.7 |  4092 | WITH ranked AS ( SELECT c.id, row_number() OVER (ORDER BY COALESCE(c.sale_price, c.price) ASC, c.id) AS positi
    53 |  75.3 |  3992 | SELECT COUNT(*) AS "_count$_all" FROM (SELECT "public"."orders"."id" FROM "public"."orders" LEFT JOIN "public"
(14 rows)

 round
--------
 228005
(1 row)
```

</details>

## Cache 2026-12-26

Cùng môi trường và kịch bản với mốc gốc.

| Người dùng | request/s trước | request/s sau | p95 trước | p95 sau |
|---|---|---|---|---|
| 40 | 114 | 116 | 41 ms | 27 ms |
| 80 | 216 | 231 | 156 ms | 32 ms |
| 120 | 265 | 339 | 407 ms | 56 ms |
| 160 | 271 | 442 | 772 ms | 96 ms |
| 200 | 265 | 514 | 1305 ms | 195 ms |
| 240 | | 521 | | 572 ms (không đạt) |
| 400 | | 565 | | 1633 ms (không đạt) |

Tỉ lệ trúng 93% (49.304 trên 52.732), cache dùng 3,5 MB, tổng thời gian câu lệnh của PostgreSQL giảm từ 228 s còn 62 s. Ở 240 người dùng trở lên, API dùng 98% một nhân còn PostgreSQL 39%: chỗ nghẽn đã chuyển sang một tiến trình Node.

## Hai bản API 2026-12-26

| Người dùng | p95 một bản | p95 hai bản | request/s một bản | request/s hai bản |
|---|---|---|---|---|
| 200 | 195 ms | 639 ms | 514 | 442 |
| 240 | 572 ms | 728 ms | 521 | 478 |
| 320 | 1112 ms | 1530 ms | 540 | 497 |
| 400 | 1633 ms | 1649 ms | 565 | 576 |

Cả hai bản đều nhận request (mỗi bản khoảng 65% một nhân), nhưng API, PostgreSQL và Nginx chia nhau đúng 2 nhân: thêm tiến trình không thêm CPU. Giữ một bản. Xem lại khi máy có từ 4 nhân.

## Mở bán 2026-12-26

**Môi trường.** `compose.perf.yaml` cộng `infra/perf/drop.compose.yaml` trên máy dev, API, PostgreSQL, Redis và Nginx ghim 2 nhân, pool 10 kết nối. **Kịch bản** `apps/api/perf/drop-k6.js`: 20 người xem hàng liên tục; ở giây 20, 1.000 tài khoản cùng bấm mua 100 đôi (chia 5 size, hoặc dồn một size). Mỗi ô là hai lượt.

| Thay đổi (cộng dồn) | Mua p95, chia size | Mua p95, một size | Xem p99 lúc mở bán, chia size | Xem p99 lúc mở bán, một size | Mất kết nối |
|---|---|---|---|---|---|
| Ban đầu | 6,0 · 5,6 s | 5,0 · 4,8 s | 6,1 · 3,7 s | 5,4 · 4,3 s | 23–48 |
| Nginx `worker_connections` 1.024 → 4.096 | 5,5 · 5,4 s | 4,6 · 4,6 s | 4,3 · 3,7 s | 3,9 · 4,6 s | 0 |
| Hết hàng thì trả lời bằng một câu đọc | 3,9 · 3,9 s | 5,0 · 4,3 s | 2,1 · 2,0 s | 4,7 · 3,1 s | 0 |
| Tối đa 5 lượt mua cùng lúc (nửa pool) | 3,1 · 3,6 s | 2,8 · 2,8 s | 0,7 · 1,4 s | 0,6 · 0,6 s | 0 |

Mọi lượt: 100 đơn của 100 người, tồn về 0, không 5xx, không 503. p95 của người xem luôn dưới 50 ms; chỉ đuôi p99 bị kéo, vì `GET /drops` không cache nên phải chờ kết nối database.

- **Chỗ nghẽn thấy được:** log Nginx ghi `1024 worker_connections are not enough`; khi hết hàng, gần 900 lượt vẫn mở transaction và chiếm cả 10 kết nối.
- **Vì sao đọc trước một mình chưa đủ:** 1.000 người tới gần như cùng lúc, phần lớn đọc khi còn hàng rồi mới xếp hàng chờ kết nối. Xếp hàng trong tiến trình trước, đọc sau, thì người chờ lâu thấy ngay là đã hết.
- **Không thử trừ kho muộn hơn trong transaction:** khoá dòng SKU chỉ kéo dài ở 100 lượt thành công, còn người hết hàng sẽ phải tạo đơn rồi mới rollback.
- **Không thêm hàng đợi vào cửa bằng Redis:** ai cũng có câu trả lời trong khoảng 3 giây, không lỗi. Xem lại nếu số người bấm lớn hơn nhiều lần, hoặc chạy nhiều bản API (giới hạn 5 hiện tính riêng từng tiến trình).

**Đo lại 2026-12-29** (gộp đường ghi đơn, xếp hàng trước mọi câu đọc, trần 1.000 người chờ, đọc chi tiết đơn sau commit), hai lượt mỗi kịch bản, trước → sau: mua p95 chia size 4,1 · 3,0 → 4,2 · 3,0 s, một size 3,1 · 3,0 → 3,6 · 3,4 s; mọi lượt 100 đơn, không 5xx, không 503. Không nhanh hơn: thay đổi này để gọn code và chặn hàng chờ, không phải để tăng tốc.

## Đăng nhập dồn dập 2026-12-27

Cùng môi trường với [mở bán](#mở-bán-2026-12-26). `apps/api/perf/login-k6.js`: 20 người xem hàng liên tục, số lượt đăng nhập mỗi giây tăng theo bậc 10 giây, mỗi lượt một tài khoản khác nhau.

| Đăng nhập mỗi giây | Đăng nhập p95 | Người xem p95 | Đăng nhập lỗi |
|---|---|---|---|
| 40 | 34–52 ms | 40–52 ms | 0% |
| 60 | 110 ms | 61 ms | 0% |
| 80 | 895 ms | 762 ms | 0% |
| 120 | 4,4–5,0 s | 5,5–6,3 s | 18–25% |

- **Lỗi thấy được:** ở bậc 120, 295 lượt đăng nhập nhận 500. Prisma tự mở transaction cho câu tìm người dùng và hết giờ chờ kết nối (P2028), còn phép đổi sang 503 chỉ bao `runInTransaction`. Chuyển phép đổi vào `error-handler`: chạy lại, 217 lượt nhận 503, không lượt nào 500.
- **Chưa giới hạn riêng số lượt băm cùng lúc:** 60 lượt mỗi giây là 3.600 lượt mỗi phút, xa mức của shop. Xem lại sau khi có số trên VPS.

## Trên VPS 2026-12-27

**Môi trường.** VPS đang chạy cửa hàng (2 vCPU burstable, 4 GB RAM), commit `f23fe5b`, bộ đo theo runbook "Khung bảo trì để đo tải" ([08](08-operations.md) mục 9), không chạy worker và giám sát. k6 bắn từ máy chủ dự án, gọi thẳng, không qua Cloudflare; độ trễ mạng khoảng 30–50 ms nằm trong mọi số dưới đây. CPU credit trước khi đo là 923; CPU steal bằng 0 suốt buổi, nên đây là sức của máy khi còn credit.

**NFR-01 đạt:** `products-k6.js`, 20 người dùng: p95 61 ms, p99 94 ms, 450 request/s, 0 lỗi.

| Người dùng | request/s | p95 | p99 | Lỗi |
|---|---|---|---|---|
| 20 | 52 | 76 ms | 131 ms | 0% |
| 40 | 103 | 77 ms | 125 ms | 0% |
| 80 | 208 | 87 ms | 167 ms | 0% |
| 120 | 298 | 133 ms | 317 ms | 0% |
| 160 | 383 | 205 ms | 488 ms | 0% |
| 200 | 426 | 432 ms | 759 ms | 0% (không đạt) |
| 250 | 464 | 630 ms | 1154 ms | 0% (không đạt) |
| 300 | 464 | 1131 ms | 1588 ms | 0% (không đạt) |

Chỗ nghẽn giống máy dev: ở trần, API dùng khoảng 100% một nhân. Câu SQL tốn nhất là của trang tổng quan quản trị (473–684 ms mỗi câu trên 200.000 đơn), không phải của khách.

**Đăng nhập dồn dập:**

| Đăng nhập mỗi giây | Đăng nhập p95 | Người xem p95 | Đăng nhập lỗi |
|---|---|---|---|
| 20 | 74 ms | 87 ms | 0% |
| 40 | 89 ms | 95 ms | 0% |
| 80 | 2,6 s | 3,2 s | 0% |
| 120 | 4,6 s | 6,1 s | 33%, đều là 503 |

**Mở bán, 1.000 người tranh 100 đôi:**

| | Mua p95 | Xem p99 lúc mở bán | 500 | Đơn |
|---|---|---|---|---|
| Trước, 4 lượt | 3,2–3,8 s | 0,5–0,9 s | 30 ở một lượt, 0 ở ba lượt | 100 mỗi lượt |
| Nginx mở được 8.192 file, 2 lượt | 3,6–3,8 s | 0,6–1,7 s | 0 | 100 mỗi lượt |

- **30 lỗi 500 do Nginx**, không tới API: `socket() failed (24: No file descriptors available)`. Docker trên VPS cho mỗi tiến trình 1.024 file mở, máy dev cho hơn một triệu. Sau khi nâng, một tiến trình mở tới 1.045 file.

**Chạy 30 phút, 100 người dùng:** 239–251 request/s, p95 94–194 ms, không 5xx. Các lượt không đạt (dưới 0,15%) là 4xx đúng luật, như giỏ đầy.

- **RAM của API tăng đều,** trung bình mỗi 5 phút: 193, 207, 220, 235, 251, 261 MB (trần 512 MB). 30 phút chưa đủ để biết là rò bộ nhớ hay V8 chưa cần dọn; phải đo riêng. Ở cửa hàng thật, tải thấp, RAM của API đứng quanh 208 MB từ 1 giờ tới 11 giờ cùng ngày.

**Chưa đo:** lúc hết CPU credit (máy chạy hết công suất phải hơn 7 giờ mới cạn), đường đi qua Cloudflare, và lúc worker cùng giám sát chạy cạnh API.

## Truy vấn thanh toán 2026-12-28

**Câu hỏi:** đối soát (chạy định kỳ) và tìm đơn bị thu hai lần (trang quản trị) có cần thêm index không? Đo bằng `EXPLAIN ANALYZE` trên PostgreSQL của Testcontainers, 300.000 giao dịch (70% thành công, 20% hết hạn).

| Truy vấn | Hiện tại | Nếu thêm index một phần |
|---|---|---|
| Đối soát | 13 ms (quét song song cả bảng) | 0,24 ms |
| Đơn bị thu hai lần | 93 ms | 39 ms |

**Kết luận: chưa thêm.** 300.000 giao dịch là hàng năm đơn của shop, mà cả hai câu vẫn dưới 0,1 giây và không nằm trên đường khách chờ. Xem lại khi `pg_stat_statements` cho thấy chúng tốn đáng kể.

## Truy vấn quản trị 2026-12-29

PostgreSQL trên máy dev, 20.000 khách, 200.000 đơn; câu SQL thật của Prisma, đọc bằng `auto_explain`. Thời gian là cả câu đếm lẫn câu lấy trang, trung bình 5 lần.

| Trang | Trước | Sau | Số trang đĩa đọc mỗi câu |
|---|---|---|---|
| Danh sách khách | 54 ms | 12 ms | ~4.900 → dưới 40 (đếm đơn: 6) |
| Tìm đơn theo tên khách | 81 ms | 14 ms | ~5.900 → 26–33 |
| Tìm đơn theo một phần mã | 56 ms | 30 ms | ~5.900 → 816 |

- Danh sách khách: `_count` của Prisma đếm đơn của mọi khách rồi mới cắt trang; giờ đếm riêng cho 20 người đang hiện.
- Tìm đơn: tìm khách trước rồi lọc `user_id`, cùng index trigram trên `orders.code`. Từ khoá khớp hơn 500 khách thì nối bảng như cũ, để không mất kết quả.
- Trang tổng quan chạy tối đa 3 câu cùng lúc (trước là 7 việc, hơn 10 câu trên pool 10).

## Dọn database 2026-12-29

**Chỉ mục `skus (size, colorway_id) WHERE stock > 0`:** vì `stock` nằm trong điều kiện của nó, mỗi lần trừ kho phải ghi lại mọi chỉ mục của bảng (không HOT được). Đo trên máy dev với 5.151 sản phẩm, 136.653 size, cache tắt, hai lượt; ghi bằng `pgbench` 8 kết nối, 40.000 lần cập nhật tồn.

| | Có chỉ mục | Bỏ chỉ mục |
|---|---|---|
| `GET /products?size=42` | 24 ms | 31–35 ms |
| `GET /products?size=XS&page=5` | 26–29 ms | 39–42 ms |
| Cập nhật tồn mỗi giây | 7.400–8.100 | 8.300–9.100 |
| Cập nhật HOT | 0% | 93% |

**Kết luận: giữ.** Khách lọc theo size nhiều hơn hẳn số lần trừ kho (trên VPS mới hơn 2.700 lần cập nhật `skus`). Xem lại khi đợt mở bán đông làm ghi thành chỗ nghẽn.

**Chỉ mục khác:** trên VPS, chỉ mục chưa được quét lần nào hầu hết là khoá chính, ràng buộc duy nhất hoặc bảng còn vài dòng; dữ liệu quá ít để kết luận, không bỏ gì.

**`effective_cache_size`:** đặt 512 MB cho container 768 MB (trước là mặc định 4 GB).

## Trên VPS 2026-12-29: bật đủ worker, log, trace

**Môi trường.** Như lần 2026-12-27, commit `8bcc215`, thêm `infra/perf/full.compose.yaml`: worker, log mức `info`, trace, Prometheus, Tempo; thư vào Mailpit. Chưa ghi CPU credit nên không loại trừ được máy bị hãm. Giữa hai lần đo còn có toàn bộ code của đợt 1–6, nên chênh lệch dưới đây **không tách được** phần của trace, log với phần của code mới. **Đây là mốc so sánh cho đợt 7–10.**

**NFR-01 đạt:** 20 người dùng: p95 76 ms, p99 101 ms, 335 request/s, 0 lỗi (lần trước 61 ms, 450 request/s).

| Người dùng | request/s | p95 | p99 | Lỗi |
|---|---|---|---|---|
| 20 | 50 | 106 ms | 125 ms | 0,44% |
| 40 | 94 | 127 ms | 737 ms | 0,34% |
| 80 | 192 | 149 ms | 284 ms | 0,03% |
| 120 | 258 | 339 ms | 592 ms | 0,01% (không đạt) |
| 160 | 274 | 696 ms | 1173 ms | 0% (không đạt) |
| 200 | 289 | 1141 ms | 1977 ms | 0,18% (không đạt) |
| 250 | 295 | 1846 ms | 2866 ms | 0,05% (không đạt) |
| 300 | 324 | 2251 ms | 3245 ms | 0,14% (không đạt) |

Bậc cao nhất còn đạt giảm từ 160 xuống 80 người dùng, trần từ 464 xuống 324 request/s. Đây là **một lượt đo duy nhất**, và Tempo chết khoảng 1,5 phút sau khi bắt đầu, nên chưa đủ để kết luận cửa hàng chậm đi một nửa.

**Bảng trên là lần 2. Lần 1 bị loại** (bổ sung 2027-01-01):

| Người dùng | request/s | p95 | p99 | Lỗi |
|---|---|---|---|---|
| 20 | 49 | 108 ms | 158 ms | 0% |
| 40 | 99 | 109 ms | 191 ms | 0% |
| 80 | 187 | 125 ms | 278 ms | 0,37% |
| 120 | 272 | 127 ms | 231 ms | 0,74% |
| 160 | 351 | 179 ms | 432 ms | 0,76% |
| 200 | 397 | 365 ms | 1019 ms | 0,57% (không đạt) |
| 250 | 435 | 579 ms | 1346 ms | 0% (không đạt) |
| 300 | 429 | 1189 ms | 2312 ms | 0,03% (không đạt) |

- **Vì sao loại:** lần 1 chạy khi chưa nới trần 100 lần đăng nhập mỗi 15 phút theo IP. Trong `browse-k6.js`, người dùng ảo không đăng nhập được thì bỏ qua giỏ và đặt hàng, nên tải nhẹ hơn thật. Log không ghi mã trả về, nên đây là suy từ script.
- **Còn phải làm:** đo lại ít nhất hai lượt, có nới trần đăng nhập, Tempo sống suốt buổi, ghi CPU credit và mã lỗi.

<details>
<summary>Số thô: hai lần đo tăng tải trên VPS</summary>

Lần 1, bị loại:

```text
  VU   thông lượng      p95          p99          lỗi
  20      49 req/s  p95   108 ms  p99   158 ms  lỗi 0.00%  đạt
  40      99 req/s  p95   109 ms  p99   191 ms  lỗi 0.00%  đạt
  80     187 req/s  p95   125 ms  p99   278 ms  lỗi 0.37%  đạt
 120     272 req/s  p95   127 ms  p99   231 ms  lỗi 0.74%  đạt
 160     351 req/s  p95   179 ms  p99   432 ms  lỗi 0.76%  đạt
 200     397 req/s  p95   365 ms  p99  1019 ms  lỗi 0.57%  KHÔNG ĐẠT
 250     435 req/s  p95   579 ms  p99  1346 ms  lỗi 0.00%  KHÔNG ĐẠT
 300     429 req/s  p95  1189 ms  p99  2312 ms  lỗi 0.03%  KHÔNG ĐẠT
time="2026-12-29T15:05:53Z" level=error msg="thresholds on metrics 'http_req_duration{scenario:step_5_vus_200}, http_req_duration{scenario:step_6_vus_250}, http_req_duration{scenario:step_7_vus_300}' have been crossed"
```

Lần 2:

```text
  VU   thông lượng      p95          p99          lỗi
  20      50 req/s  p95   106 ms  p99   125 ms  lỗi 0.44%  đạt
  40      94 req/s  p95   127 ms  p99   737 ms  lỗi 0.34%  đạt
  80     192 req/s  p95   149 ms  p99   284 ms  lỗi 0.03%  đạt
 120     258 req/s  p95   339 ms  p99   592 ms  lỗi 0.01%  KHÔNG ĐẠT
 160     274 req/s  p95   696 ms  p99  1173 ms  lỗi 0.00%  KHÔNG ĐẠT
 200     289 req/s  p95  1141 ms  p99  1977 ms  lỗi 0.18%  KHÔNG ĐẠT
 250     295 req/s  p95  1846 ms  p99  2866 ms  lỗi 0.05%  KHÔNG ĐẠT
 300     324 req/s  p95  2251 ms  p99  3245 ms  lỗi 0.14%  KHÔNG ĐẠT
time="2026-12-29T15:19:14Z" level=error msg="thresholds on metrics 'http_req_duration{scenario:step_3_vus_120}, http_req_duration{scenario:step_4_vus_160}, http_req_duration{scenario:step_5_vus_200}, http_req_duration{scenario:step_6_vus_250}, http_req_duration{scenario:step_7_vus_300}' have been crossed"
```

</details>

| Đăng nhập mỗi giây | Đăng nhập p95 | Người xem p95 | Đăng nhập lỗi |
|---|---|---|---|
| 20 | 95 ms | 116 ms | 0% |
| 40 | 228 ms | 241 ms | 0% |
| 80 | 4,9 s | 5,8 s | 14% |
| 120 | 4,8 s | 6,0 s | 52% |

**Mở bán, 1.000 người tranh 100 đôi:** đúng 100 đơn ở cả hai lượt, không 5xx. Mua p95 7,3 s (chia 5 size) và 5,7 s (dồn một size), lần trước 3,6–3,8 s. Lượt chia size có 10 request đứt kết nối (`EOF`), gửi lại thì được; chưa tìm nguyên nhân.

**CPU và RAM** (trung bình / cao nhất; 100% là một nhân):

| Container | Tăng tải, 120–300 người | Đăng nhập 80–120/s | RAM cao nhất |
|---|---|---|---|
| api | 108 / 133% | 138 / 173% | 321 / 512 MB |
| postgres | 40 / 73% | 13 / 17% | 329 / 768 MB |
| web (Nginx) | 11 / 36% | 12 / 22% | 78 / 128 MB |
| worker | 4 / 25% | dưới 1% | 250 / 384 MB |

Chỗ nghẽn vẫn là API; lúc đăng nhập dồn là băm mật khẩu.

**Giữ 100 người dùng 15 phút:** 231–235 request/s, p95 142–174 ms. RAM API đứng quanh 300–310 MB, không tăng dần. Tỉ lệ lỗi 0,7–3,7%, hai trong ba bậc quá 1%; **chưa xác định được lỗi gì** vì k6 không in mã trả về và log đã mất cùng container.

**Câu SQL tốn nhất** (273 lượt mỗi câu, đều của trang tổng quan): doanh thu theo ngày 359 ms, hàng bán chạy 293 ms, `findDoubleChargedOrderIds` 279 ms (gom nhóm mọi khoản thu thành công ở mỗi lần mở trang).

**Hai việc phát hiện thêm:**

- **Tempo chết giữa buổi đo** (lúc 15:12 UTC, sau khi RAM chạm trần 256 MB nhiều lần; gần như chắc bị giết vì hết RAM, chưa xác nhận bằng log). Từ bài tăng tải hợp lệ trở đi, API vẫn tạo trace nhưng không gửi được. Bản thật dùng cùng trần này.
- **Bộ đo đăng nhập hỏng từ đợt 4:** trần 100 lần đăng nhập mỗi 15 phút theo IP làm k6 bị 429. Lượt đầu của cả bài đăng nhập lẫn bài tăng tải bị bỏ; lượt trên đây đã nới trần trong Redis của bộ đo ([08](08-operations.md) mục 9).

## Đọc nhanh khi dữ liệu lớn 2026-12-30

Máy dev, PostgreSQL 17 trong Docker (`effective_cache_size` 512 MB), **1.000.000 đơn** sinh bằng `history.sql -v orders=1000000`. `EXPLAIN (ANALYZE, BUFFERS)`, lấy lượt thứ ba (cache đã ấm).

### `orders.delivered_at`

| Truy vấn | Trước | Sau |
|---|---|---|
| Doanh thu 60 ngày (trang tổng quan 30 ngày và kỳ trước) | 164 ms | 104 ms |
| Hàng bán chạy 30 ngày | 142 ms | 77 ms |

Trước: nối `order_status_history` với `orders` để biết lúc giao. Sau: `Index Only Scan` trên `orders_delivered_at_idx`, không đọc bảng.

### Bảng doanh số ngày

Cùng bộ 1 triệu đơn, đo trong code (7 lượt, lấy trung vị). Cả hai cách ra cùng tổng doanh thu và số đơn.

| Đọc doanh số | Tính trực tiếp | Từ `daily_sales` và hôm nay |
|---|---|---|
| 60 ngày | 46 ms | 9 ms |
| 180 ngày | 116 ms | 8 ms |

Chốt lần đầu 362 ngày mất 1,7 giây; sau đó mỗi ngày một dòng.

### Tìm đơn bị thu hai lần

`findDoubleChargedOrderIds` chạy mỗi lần mở trang tổng quan và gom nhóm mọi khoản thu đang giữ.

| 333.334 khoản thu | Thời gian | Trang đọc |
|---|---|---|
| Trước | 132 ms | 334.977 |
| Có index một phần, câu viết bằng SQL | 46 ms | 1.204 |

Index tốn 9,7 MB. Cùng index đó nhưng câu do Prisma sinh thì vẫn 171 ms: trạng thái đi dưới dạng tham số ép sang enum, PostgreSQL không chứng minh được câu khớp điều kiện của index.

### Hai việc đã đo và không giữ

**Phân trang keyset** (danh sách đơn, 20 dòng mỗi trang, 1 triệu đơn):

| | Thời gian |
|---|---|
| Trang 1 | 0,7 ms |
| Trang 1.000, `OFFSET` | 8 ms |
| Trang 1.000, keyset | 1,5 ms |
| Trang 10.000, `OFFSET` | 101 ms |
| Đếm tổng số đơn, chạy ở mọi trang | 64–110 ms |

Keyset chỉ đáng kể khi lật rất sâu, đổi lại mất số trang trên giao diện. Phần tốn là câu đếm tổng, keyset không đụng tới. Giữ `OFFSET`; danh sách nào cần cuộn vô tận hay xuất dữ liệu theo lô thì xét lại.

**Chia nhật ký theo tháng** (bản sao 2 triệu dòng, 26 mảnh):

| Truy vấn | Một bảng | Chia tháng |
|---|---|---|
| Trang đầu | 0,18 ms | 0,19 ms (lập kế hoạch 7 ms, so với 1 ms) |
| Đếm tổng | 39 ms | 48 ms |
| Đếm một loại | 51 ms | 53 ms |
| Đếm trong một tháng | 7 ms | 15 ms |

Trang nhật ký không lọc theo ngày, nên không truy vấn nào được lợi; lợi ích còn lại là xoá cả tháng cũ, mà hiện giữ tất cả. Không làm.

## Nginx giữ danh mục 2 giây (2026-12-30)

Đo trên máy dev: image của commit, mọi container ghim vào 2 nhân, k6 ở nhân khác, mỗi lượt 45 giây gọi `/categories`, `/sports`, 6 kiểu danh sách và chi tiết sản phẩm, không nghỉ. Danh mục là dữ liệu seed thật, ít sản phẩm và ít kiểu câu hỏi, nên tỉ lệ trúng cao hơn thực tế.

| Người dùng ảo | | Request/giây | p95 | Lỗi |
|---|---|---|---|---|
| 20 | Trước | 1.032 | 27 ms | 0 |
| 20 | Sau | 14.718 | 2,6 ms | 0 |
| 100 | Trước | 430–530 | 115–175 ms | 500 và 503 vì hết giờ chờ kết nối database |
| 100 | Sau | 7.673 | 21 ms | 0 |

Trước, nghẽn là CPU của API (khoảng 115%). Sau, request trúng không tới API, phần tốn là CPU của Nginx. Ở 100 người, con số thấp hơn 20 người vì bản hết hạn thì các request đang tới cùng đi xuống API: không bật `proxy_cache_use_stale updating` để không trả bản cũ hơn 2 giây.

## Giới hạn số lượt băm mật khẩu (2026-12-30)

Cùng máy và cách ghim 2 nhân như trên: 20 người xem hàng liên tục, số lượt đăng nhập mỗi giây tăng theo bậc 20 giây. API băm tối đa (số nhân − 1) mật khẩu cùng lúc, chờ tối đa 32 lượt, quá thì 503.

| 80 lượt đăng nhập mỗi giây | Trước (2 lượt đo) | Sau (5 lượt đo) |
|---|---|---|
| Người xem, p95 | 6,4–6,8 s | 0,1–1,0 s |
| Đăng nhập xong mỗi giây | 52–53 | 24–47 |
| Đăng nhập bị từ chối | 24–25% | 42–71% |
| Đăng nhập được, p95 | 7,5–7,8 s | 1,0–2,3 s |

Đổi lấy người xem không bị kéo theo bằng việc nhận ít lượt đăng nhập hơn: một nhân dành cho băm, nên trần khoảng 40–50 lượt mỗi giây, đúng mức VPS đã chịu êm. Máy đo lúc đó còn chạy bộ test của dự án khác, có lượt khựng vài giây ở cả hai bản, nên đây là khoảng giá trị chứ không phải một con số.

## Gửi email song song (2026-12-30)

200 thư vào Mailpit qua một đường mạng giả lập chậm 50 ms mỗi chiều, vì gửi trong cùng máy không cho thấy cái giá của bắt tay SMTP ở xa.

| | Thời gian | Thư mỗi giây |
|---|---|---|
| Trước: từng thư, mỗi thư một kết nối | 138 s | 1,4 |
| Sau: 5 thư cùng lúc, giữ kết nối, trần 8/s | 25 s | 7,9 |

Sau thì trần 8 thư mỗi giây là chỗ chặn, cố ý. Thư của cùng một đơn vẫn gửi nối nhau.

## Hai bản API (2026-12-30)

Máy dev ghim 2 nhân, mỗi lượt 45 giây: một request danh mục (Nginx giữ) và bốn request không cache (`/drops`, giỏ, đơn, địa chỉ) của khách đã đăng nhập. Mỗi mức đo hai lượt.

| Người dùng ảo | 1 bản: request/giây, p95 | 2 bản: request/giây, p95 |
|---|---|---|
| 20 | 564–595, 76–80 ms | 658–716, 59–69 ms |
| 100 | 591–612, 430–445 ms | 683–696, 390–392 ms |

Hai bản hơn khoảng 10–15%, không lỗi ở cả hai. Vẫn để mặc định 1: VPS còn chạy nhiều thứ khác trên 2 nhân, lần đo 2026-12-26 trên máy dev (PERF-04) hai bản chậm hơn (p95 639 ms so với 195 ms), và bản thứ hai tốn thêm khoảng 200 MB. Muốn thử lại thì đặt `API_INSTANCES=2` trong `.env`.

## Deploy trong lúc có tải (2026-12-30)

Máy dev, 20 người ảo gọi `/drops` và gửi một request đăng nhập rỗng, giữa chừng đổi sang tag mới. Mỗi cách đo hai lượt, khoảng 6.000 request mỗi endpoint.

| | Request hỏng mỗi endpoint | 502 từ Nginx | Thời gian deploy |
|---|---|---|---|
| Trước: `docker compose up` thẳng | 74–491 | 34–431 | 20 s |
| Sau: bật API mới rồi mới tắt API cũ | 5–40 | 0 | 40 s |

Số còn lại là lúc container Nginx được tạo lại (không kết nối được, hoặc kết nối cũ treo). Muốn về 0 thì không được tạo lại Nginx ở mỗi lần deploy, hoặc cần hai Nginx sau một bộ chia tải; chưa làm.

## PgBouncer chế độ transaction (2026-12-30)

Cùng bộ tải với "Hai bản API" (không kèm bước đăng nhập), một bản API, PgBouncer 1.24 giữ 10 kết nối tới PostgreSQL. Mỗi mức đo hai lượt.

| Người dùng ảo | Nối thẳng: request/giây, p95 | Qua PgBouncer: request/giây, p95 |
|---|---|---|
| 20 | 565–590, 83–84 ms | 590–593, 81–82 ms |
| 100 | 602–685, 412–449 ms | 620–635, 430–446 ms |

Không khác nhau ngoài dao động giữa hai lượt, mà PgBouncer tốn thêm khoảng 6–7% một nhân. Hệ thống dùng khoảng 30 kết nối trên trần 100 của PostgreSQL nên chưa có gì để gộp. **Không giữ.** Xét lại khi số tiến trình × `DATABASE_POOL_SIZE` tiến gần `max_connections`; khi đó phải chuyển các hạn chờ trong `prisma.ts` sang `ALTER ROLE stride_app`, vì PgBouncer bỏ qua chúng lúc mở kết nối.
