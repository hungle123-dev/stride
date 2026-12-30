# 07. Việc chạy nền và vận hành

Những việc không nên làm trong lúc khách đang chờ, và cách giữ cho cửa hàng chạy.

## 1. Hai tiến trình từ một bộ mã

| Tiến trình | Nhận việc từ | Làm gì |
|---|---|---|
| API ([server.ts](../../apps/api/src/server.ts)) | HTTP | Trả lời khách |
| Worker ([worker.ts](../../apps/api/src/worker.ts)) | Đồng hồ và hàng đợi | Gửi email, huỷ đơn quá hạn, đối soát, dọn dẹp |

Cùng image, khác lệnh khởi động. Worker treo thì khách vẫn mua được.

## 2. Gửi email: outbox và hàng đợi

**Bài toán ghi hai nơi.** Đặt đơn xong phải gửi email. Nếu làm tuần tự:

- ghi đơn rồi gửi: tiến trình chết ở giữa thì mất email;
- gửi rồi ghi đơn: ghi lỗi thì khách nhận thư cho đơn không tồn tại.

PostgreSQL và máy chủ thư không chung một transaction được.

**Outbox.** Ghi "cần gửi" vào bảng `outbox_events`, **cùng transaction** với đơn. Một vòng lặp chuyển sang hàng đợi.

```mermaid
flowchart LR
    A[API<br/>transaction] -->|đơn + sự kiện| O[(outbox_events)]
    R[relay<br/>mỗi 1 giây] -->|đọc| O
    R -->|jobId = id sự kiện| Q[(Redis<br/>BullMQ)]
    Q --> W[worker gửi] --> S[SMTP]
```

```sql
SELECT … FROM outbox_events WHERE dispatched_at IS NULL
ORDER BY created_at, id LIMIT 100
FOR NO KEY UPDATE SKIP LOCKED
```

`SKIP LOCKED`: hai worker cùng chạy thì mỗi bên lấy phần khác nhau, không chờ nhau.

**Đẩy rồi chết trước khi đánh dấu?** Lần sau đẩy lại cùng `jobId`, BullMQ bỏ qua. Kết quả là "ít nhất một lần" ở outbox cộng khử trùng ở hàng đợi.

### 2.1. Hàng đợi

| Cài đặt | Giá trị | Vì sao |
|---|---|---|
| `attempts` | 11 | 30 giây rồi gấp đôi, tổng khoảng 8,5 giờ: máy chủ thư hỏng qua đêm vẫn gửi được |
| Lệch ngẫu nhiên | ±25% | Máy chủ thư sống lại không bị dội cùng lúc |
| `concurrency` | 5 | Một đợt báo hàng không làm nghẽn |
| `limiter` | 8 thư/giây | Dưới trần của nhà cung cấp SMTP |
| `priority` | báo hàng đi sau | Thư đặt lại mật khẩu không phải chờ |
| Cùng đơn | gửi lần lượt | Thư "đã giao" không tới trước thư "đã xác nhận" |
| Hết lượt | giữ ở `failed` 30 ngày | Đẩy lại bằng tay được |

Email **ít nhất một lần**, không phải đúng một lần: máy chủ thư nhận rồi mà phản hồi mất thì thư có thể gửi lại.

Link đặt lại mật khẩu đã hết hạn thì bỏ, không gửi link chết.

## 3. Vòng lặp định kỳ

| Việc | Chu kỳ |
|---|---|
| Chuyển outbox sang hàng đợi | 1 giây |
| Huỷ đơn online quá hạn | 1 phút |
| Đối soát thanh toán | 1 phút |
| Xếp thư báo có hàng lại | 1 phút |
| Chốt doanh số ngày đã qua | 1 giờ |
| Dọn outbox, đăng ký báo hàng, token cũ | 1 giờ |
| Đẩy bản sao lưu lên R2 | 1 giờ |

[repeat.ts](../../apps/api/src/shared/infra/repeat.ts) không dùng `setInterval`: chạy **xong** mới hẹn lần sau, nên một lần chạy chậm không chồng lên lần kế. Mỗi việc ghi số đo "lần thành công cuối", để cảnh báo biết việc nào đang hỏng.

## 4. Tắt êm

Nhận `SIGTERM` thì:

1. Ngừng nhận việc mới.
2. Đợi việc đang làm xong.
3. Đóng Redis, database.
4. Quá 25 giây thì ép thoát (Docker cho 30 giây).

Job chưa lấy vẫn nằm trong Redis.

## 5. Khi một thứ phía sau hỏng

| Hỏng | Cửa hàng làm gì |
|---|---|
| Redis cache | Đọc thẳng database |
| Redis hàng đợi | Email nằm lại outbox; giới hạn đếm trong bộ nhớ |
| Máy chủ thư | Thử lại tới 8,5 giờ |
| VNPay API | Ngắt mạch, hỏi lại sau |
| Database bận hay mất | `503` kèm `Retry-After`, không phải `500` |

Kết nối database có hạn ở mọi chỗ chờ: nối 10 giây, chờ khoá 10 giây, câu lệnh 15 giây, transaction bỏ không 30 giây. Không có hạn thì một câu treo giữ kết nối mãi, pool cạn là cả API đứng.

Redis dùng cho request của khách có hạn 200 mili giây: thà dùng cách dự phòng còn hơn bắt khách chờ.

## 6. Trên máy chủ

```mermaid
flowchart LR
    K[Khách] --> CF[Cloudflare] --> N[Nginx<br/>web] --> A[api]
    A --> P[(postgres)]
    A --> R[(redis)]
    A --> C[(cache)]
    W[worker] --> P
    W --> R
    PR[prometheus] --> A
    PR --> W
    G[grafana] --> PR
    G --> T[tempo]
```

Một VPS, Docker Compose ([compose.prod.yaml](../../compose.prod.yaml)). Database và Redis không mở cổng ra ngoài.

**Nginx** làm: nhận HTTPS, phục vụ file của web, chuyển `/api/` vào API, giữ danh mục 2 giây, đặt header bảo mật, ghi log không kèm query string và IP.

### 6.1. Deploy

Commit vào `main` → CI → build image, quét lỗ hổng, đẩy lên GHCR → SSH vào VPS chạy [deploy.sh](../../infra/deploy/deploy.sh) → kiểm trang và chạy smoke test.

`deploy.sh` làm:

1. Kéo image **trước** khi đổi gì.
2. Chụp database.
3. Chạy migration.
4. **Đổi API không gián đoạn:** bật container mới cạnh container cũ, đợi healthy, đợi Nginx hỏi lại DNS, rồi mới tắt cái cũ.
5. Hỏng thì quay về bản trước.

Vì bản cũ chạy song song với schema mới trong lúc đổi, và vì rollback không đảo migration, mọi migration phải theo kiểu **mở rộng → chuyển → thu hẹp**: thêm cột trước, dùng cột mới ở bản sau, bỏ cột cũ sau nữa.

Key SSH của CI là *forced command*: chỉ chạy được `deploy.sh`.

### 6.2. Quyền trong database

API và worker dùng tài khoản `stride_app`: đọc ghi dữ liệu, không sửa cấu trúc, không sửa được nhật ký và lịch sử đơn. Migration dùng tài khoản chủ. Lỗ SQL injection nếu có cũng không `DROP TABLE` được.

### 6.3. Sao lưu

`pg_dump` mỗi ngày, giữ 7 bản trên VPS, worker chép bản mới nhất lên R2. Mất cả VPS vẫn còn dữ liệu.

### 6.4. Nhìn thấy sự cố

| Công cụ | Trả lời câu hỏi |
|---|---|
| Log JSON có `requestId` | Request này đã đi qua đâu |
| Prometheus | Bao nhiêu request, chậm bao nhiêu, lỗi gì |
| Grafana | Biểu đồ và cảnh báo |
| Tempo (OpenTelemetry) | Thời gian của một request nằm ở đâu |
| `pg_stat_statements` | Câu SQL nào tốn nhất |

Cảnh báo đang có: lỗi 5xx quá 5%, SLO danh sách sản phẩm, outbox kẹt, job email hỏng, việc nền không chạy, chưa sao lưu quá một ngày, đĩa còn dưới 15%, API hay worker không trả số đo.

Thao tác cụ thể khi có sự cố nằm ở [08-operations.md](../08-operations.md), phần Runbook.

## Tự kiểm tra

1. Vì sao không gọi máy chủ thư ngay trong request đặt hàng?
2. `jobId = id sự kiện` giải quyết trường hợp nào?
3. Vì sao đổi tên một cột trong một lần deploy là nguy hiểm?
4. Redis hàng đợi tắt 10 phút thì mất gì?
