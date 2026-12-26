# 11. Nhật ký hiệu năng

| Trạng thái | Cập nhật | Liên quan |
|---|---|---|
| Đang ghi | 2026-12-26 | [02. SRS](02-srs.md) NFR-01, NFR-07, NFR-14, NFR-15; [09. Lộ trình](09-roadmap.md) mục 11 |

Mỗi thành phần hạ tầng thêm vào từ M7 phải có một mục ở đây: chỗ nghẽn đo được trước, thay đổi, số đo sau. Một thử nghiệm không giúp được gì cũng ghi lại, kèm lý do bỏ. Cách chạy k6 và bảng số đo NFR-01 nằm ở [08. Vận hành](08-operations.md), mục "Đo tải".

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

Chạy lại cả 7 bậc: vẫn gãy ở 120 người dùng (259 request/s, p95 495 ms), không lỗi 5xx. Đúng như số đo: hơn nửa thời gian của PostgreSQL là danh mục công khai (đếm facets khoảng 25%, danh sách sản phẩm khoảng 25%), index không giúp được phần đó.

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

## Chưa đo trên VPS

Ngày 2026-12-26 chủ dự án bỏ lần đo trên VPS. Mọi số ở trên là của máy dev ghim 2 nhân, không phải của VPS (CPU burst, mạng thật). Muốn đo thì theo runbook "Khung bảo trì để đo tải" ([08](08-operations.md) mục 9), bước 8 cho cách so trước và sau.
