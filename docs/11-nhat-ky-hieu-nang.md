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
