# Số đo thô

Kết quả nguyên văn của các lần đo trong [nhật ký hiệu năng](../11-nhat-ky-hieu-nang.md), để đối chiếu với số đã tóm tắt. Không sửa các file `.txt` ở đây.

| File | Mục trong nhật ký |
|---|---|
| `2026-12-26-moc-goc*` | [Mốc gốc](../11-nhat-ky-hieu-nang.md#mốc-gốc-2026-12-26) |
| `2026-12-26-index-*` | [Index](../11-nhat-ky-hieu-nang.md#index-2026-12-26) |
| `2026-12-26-cache-*` | [Cache](../11-nhat-ky-hieu-nang.md#cache-2026-12-26) |
| `2026-12-26-hai-ban-api` | [Hai bản API](../11-nhat-ky-hieu-nang.md#hai-bản-api-2026-12-26) |
| `2026-12-27-vps` | [Trên VPS 2026-12-27](../11-nhat-ky-hieu-nang.md#trên-vps-2026-12-27), trừ bài 30 phút và hai lượt mở bán sau khi nâng số file mở |
| `2026-12-29-vps-*` | [Trên VPS 2026-12-29](../11-nhat-ky-hieu-nang.md#trên-vps-2026-12-29-bật-đủ-worker-log-trace) |
| `2026-12-30-delivered-at-*` | [`orders.delivered_at`](../11-nhat-ky-hieu-nang.md#ordersdelivered_at); nhật ký lấy lượt 3 |
| `2026-12-30-nginx-*` | [Nginx giữ danh mục](../11-nhat-ky-hieu-nang.md#nginx-giữ-danh-mục-2-giây-2026-12-30) |
| `2026-12-30-deploy-*` | [Deploy trong lúc có tải](../11-nhat-ky-hieu-nang.md#deploy-trong-lúc-có-tải-2026-12-30), chỉ một trong hai lượt |

Các mục khác của nhật ký chưa có số thô ở đây. Nhóm `index` và `pg-stat-statements` lấy lại từ màn hình lệnh: đã bỏ các dòng không thuộc phép đo và khoảng trắng cuối dòng.

## Cách đọc

- **Bài tăng tải** (`VU thông lượng p95 p99 lỗi`): bảng do `apps/api/perf/browse-k6.js` in ra từ số của k6. "Đạt" là p95 dưới 300 ms và lỗi dưới 1%.
- **Bảng của k6:** `http_req_duration` là thời gian trả lời, `http_reqs` là số request và số request mỗi giây, `http_req_failed` là tỉ lệ lỗi.
- **`thresholds ... have been crossed`:** k6 báo có bậc không đạt, không phải script hỏng.
- **`pg_stat_statements`:** tổng thời gian bằng số lần gọi nhân trung bình. Câu nhanh mà gọi nhiều vẫn có thể tốn nhất.
- **`EXPLAIN ANALYZE`:** đọc từ dòng thụt sâu nhất ra ngoài. `Seq Scan` là đọc cả bảng, `Rows Removed by Filter` là số dòng đọc rồi bỏ (tính cho mỗi tiến trình), `Execution Time` là thời gian chạy cả câu.
- **Mở bán:** `created` đếm câu trả lời thành công, không đếm đơn. Nó có thể hơn 100, nhiều khả năng vì vài người dùng ảo chung tài khoản và `Idempotency-Key` nên nhận lại đơn cũ. Số đơn thật ở dòng `database`.
- **Deploy:** request đăng nhập rỗng luôn bị từ chối, nên `http_req_failed` khoảng 50%. Số request hỏng thật là `checks_failed`.
