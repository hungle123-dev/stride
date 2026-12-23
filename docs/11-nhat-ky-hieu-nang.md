# 11. Nhật ký hiệu năng

| Trạng thái | Cập nhật | Liên quan |
|---|---|---|
| Đang ghi | 2026-12-23 | [02. SRS](02-srs.md) NFR-01, NFR-07, NFR-14, NFR-15; [09. Lộ trình](09-roadmap.md) mục 10 |

Mỗi thành phần hạ tầng thêm vào từ M6 phải có một mục ở đây: chỗ nghẽn đo được trước, thay đổi, số đo sau. Một thử nghiệm không giúp được gì cũng ghi lại, kèm lý do bỏ. Cách chạy k6 và bảng số đo NFR-01 nằm ở [08. Vận hành](08-operations.md), mục "Đo tải".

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
| 2026-12-23 | PERF-01 | Mốc gốc và điểm gãy của `GET /products` | p95 69 ms ở 20 người dùng; trần 370–460 request/s; NFR-01 gãy ở khoảng 100 người dùng | | Một tiến trình API chạm trần một nhân CPU; PostgreSQL tốn 13 ms CPU mỗi request. Chi tiết ở mục dưới |

## PERF-01: mốc gốc và điểm gãy

**Câu hỏi.** Với seed đủ NFR-01, `GET /products` chịu được bao nhiêu, hỏng ra sao, và chỗ nghẽn đầu tiên là gì?

**Môi trường.** Windows 11, 20 nhân logic; Docker Desktop (WSL 2) được 20 nhân, 8 GB, máy còn khoảng 0,8 GB RAM trống. PostgreSQL 17 trong profile `perf` với cấu hình mặc định (`shared_buffers` 128 MB, `max_connections` 100). API bản build chạy trên Node 22.17 ở máy host, `NODE_ENV=production`, log mỗi request ra tệp, pool 10 kết nối. Seed lớn: 667 sản phẩm, 2.000 phối màu, 26.103 SKU. k6 2.4 trong container gọi qua `host.docker.internal`. Kịch bản `products-k6.js`, mỗi mức 30 giây.

**Mốc gốc** (`pnpm --filter api perf load`):

| Người dùng ảo | Request/s | p95 | p99 | Lỗi | CPU API (nhân) | CPU PostgreSQL (nhân) | NFR-01 |
|---|---|---|---|---|---|---|---|
| 20 | 369 | 68 ms | 78 ms | 0% | 1,07 | 4,76 | đạt |
| 50 | 372 | 156 ms | 168 ms | 0% | 1,06 | 4,76 | đạt |
| 100 | 356 | 329 ms | 374 ms | 0% | 1,07 | 4,75 | gãy |
| 200 | 358 | 706 ms | 735 ms | 0% | 1,06 | 5,76 | gãy |
| 400 | 430 | 1.015 ms | 1.143 ms | 0% | 1,11 | 6,73 | gãy |

**Cách hỏng.** Không có lỗi nào kể cả ở 400 người dùng; hệ thống hỏng theo kiểu chậm dần. Thông lượng đã chạm trần ngay từ 20 người dùng; thêm người chỉ làm hàng đợi dài ra, nên độ trễ tăng gần đúng tỉ lệ với số người (định luật Little: 100 người / 356 request/s ≈ 280 ms). NFR-01 (p95 ≤ 300 ms) gãy ở khoảng 100 người dùng; ba lần đo ở mức này cho p95 từ 270 đến 329 ms, tức đúng ở ranh giới.

**Tìm chỗ nghẽn: loại trừ từng giả thuyết, cùng kịch bản 100 người dùng.**

| Giả thuyết | Thử | Kết quả | Kết luận |
|---|---|---|---|
| Pool 10 kết nối là trần | `DATABASE_POOL_SIZE=20` | 439 request/s (trước 431); giữa lượt đo có 7 kết nối bận, 14 rảnh | Không phải pool |
| Ghi log mỗi request tốn | `LOG_LEVEL=warn` | 458 request/s, tăng 5% | Có tốn nhưng không phải chính |
| Mạng Docker Desktop là trần | k6 gọi `/healthz`, `/categories` | 2.865 và 1.244 request/s | Mạng chở được gấp 6 lần |
| API nghẽn CPU | CPU profile 15 giây trong lúc tải (inspector) | Luồng chính rảnh 4,7%; CPU rải đều: Node core 21%, ghi socket 12%, Prisma 10%, Express và router 11%, pg 6,5%, pino 6%, `JSON.stringify` 3,5% | **Đúng**: một tiến trình Node chạy hết một nhân |

Một request danh sách tốn khoảng 3 ms CPU ở API và 13 ms CPU ở PostgreSQL. PostgreSQL chia việc ra nhiều nhân nên chưa chạm trần (dùng 5–7 trên 20 nhân); API chỉ có một luồng chính, nên nó chạm trần trước, ở khoảng 1,1 nhân. Không có hàm nào đủ nóng để tối ưu riêng: phần lớn là chi phí của framework và driver cho mỗi request.

**Bằng chứng phía database.** Theo `pg_stat_statements`, năm câu tốn thời gian nhất đều là truy vấn thẻ sản phẩm của `findProductCards` (mỗi tổ hợp bộ lọc là một câu), trung bình 6–14 ms. `EXPLAIN (ANALYZE, BUFFERS)` của câu không lọc cho thấy subquery `LATERAL` lấy ảnh đầu tiên chạy cho cả 1.946 phối màu trước khi sắp xếp và cắt lấy 24 dòng: 5.838 trên 6.309 buffer, khoảng 8 ms mỗi lần.

**Kết luận và việc tiếp theo.**
- Giới hạn hiện tại: khoảng 400 request/s cho `GET /products`, và NFR-01 giữ được tới khoảng 80–100 người dùng đồng thời.
- Chỗ nghẽn đầu tiên là CPU của một tiến trình API. Đây đúng điều kiện của PERF-04 (nhiều bản API sau bộ chia tải).
- Nhưng chạy nhiều bản ngay thì PostgreSQL sẽ nghẽn kế tiếp: bốn bản ở khoảng 1.600 request/s cần chừng 21 nhân với 13 ms mỗi request, nhiều hơn cả máy. Vì vậy PERF-02 đi trước: sửa truy vấn thẻ sản phẩm để chỉ lấy ảnh cho 24 dòng đã cắt, rồi đo lại.
- Cache (PERF-03) giảm được cả hai phía. Chỉ xét sau PERF-02, khi biết database còn là chỗ nghẽn hay không.

