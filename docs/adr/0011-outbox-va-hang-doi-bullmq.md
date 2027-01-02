# ADR-0011: Outbox trong PostgreSQL, hàng đợi BullMQ trên Redis

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-23
- **Story:** INF-15
- **Bổ sung (INF-39):** mọi email, kể cả link tài khoản và báo có hàng, đều đi qua outbox này. API dùng Redis để đếm giới hạn ([ADR-0021](0021-dem-gioi-han-tren-redis.md)).
- **Bổ sung (INF-77):** việc lặp theo giờ chạy bằng vòng lặp tự viết (`repeatEvery`), không dùng job lặp của BullMQ. Huỷ đơn quá hạn, đối soát và cả relay outbox chỉ cần database, nên phải chạy được khi Redis hỏng. Đổi lại, chạy nhiều worker thì mỗi worker đều làm mọi việc: việc nào cũng viết để chạy trùng vẫn đúng, nhưng tốn gấp đôi. Xem lại khi cần nhiều worker.

## Bối cảnh

M5 gửi email khi đơn được tạo, đổi trạng thái hay được thanh toán (FR-NTF-02), và huỷ đơn quá hạn thanh toán mỗi phút (FR-PAY-07). Có ba ràng buộc:

- Sự kiện phải được ghi **cùng transaction** với thay đổi của đơn: API chết giữa chừng thì không mất sự kiện, transaction rollback thì không có sự kiện (FR-NTF-01).
- Mỗi sự kiện gửi tối đa một email, lỗi thì thử lại với thời gian chờ tăng dần, sau 11 lần thì vào hàng lỗi (FR-NTF-03).
- Đặt hàng không được chờ email, và không được lỗi khi máy chủ email hay hàng đợi đang hỏng (FR-NTF-04).

Gọi SMTP ngay trong request vi phạm ràng buộc thứ ba. Đẩy job vào hàng đợi ngay sau khi commit thì có thể mất sự kiện: tiến trình chết giữa lúc commit và lúc đẩy. Nên dù dùng hàng đợi nào, sự kiện cũng phải nằm trong PostgreSQL trước (mẫu transactional outbox). Câu hỏi còn lại là cái gì chuyển sự kiện từ outbox tới nơi gửi email.

## Các lựa chọn đã cân nhắc

1. **Outbox + BullMQ trên Redis.** Một relay trong worker đọc outbox, đẩy job vào BullMQ với `jobId` là id của sự kiện, rồi đánh dấu đã chuyển. BullMQ lo thử lại, backoff, hàng lỗi, job lặp theo lịch.
   - (+) Thư viện hàng đợi phổ biến nhất của Node.js.
   - (+) Redis còn dùng cho cache ở M6 và hàng đợi vào cửa ở M7.
   - (−) Thêm một dịch vụ phải chạy, sao lưu và giám sát.
2. **pg-boss: hàng đợi ngay trong PostgreSQL.** Job ghi cùng transaction với đơn nên không cần relay.
   - (+) Ít thành phần nhất.
   - (−) Cache ở M6 và M7 vẫn cần Redis hoặc một cách khác.
   - (−) Mọi lần lấy job là một truy vấn vào database chính.
3. **BullMQ 6 với backend PostgreSQL** (tuỳ chọn mới, cần thêm package `pg`). Giữ API của BullMQ mà không cần Redis.
   - (−) Ít người dùng, ít tài liệu và ví dụ hơn backend Redis.
   - (−) Không giải quyết cache của M6.

## Quyết định

Chọn 1.

- **API không kết nối Redis.** API chỉ ghi outbox trong transaction của nó. Redis hỏng thì đặt hàng vẫn chạy, sự kiện nằm chờ trong outbox (FR-NTF-04).
- **Worker là tiến trình thứ hai** (`src/worker.ts`), cùng code và cùng `config.ts` với API, chạy relay và mọi bộ xử lý job. Tắt êm giống API: đợi job đang chạy tối đa 10 giây.
- **Hai tầng mới trong `apps/api/src`:**
  - `queues/*.queue.ts`: bọc BullMQ (tên hàng đợi, tạo `Queue` và `Worker`, tuỳ chọn thử lại);
  - `jobs/*.job.ts`: nhận dữ liệu job và gọi service, giống controller nhận request.

  Chỉ `queues/`, `utils/redis.ts` và `worker.ts` được import `bullmq` và `ioredis`. Luật nằm trong `.dependency-cruiser.cjs` ([03. Kiến trúc](../03-architecture.md) mục 3.1).
- **Chống gửi trùng có hai lớp.** Relay đánh dấu sự kiện đã chuyển sau khi đẩy. Nếu chết trước khi đánh dấu, lần chạy sau đẩy lại cùng `jobId` và BullMQ bỏ qua.
- **Redis chạy với `maxmemory-policy noeviction` và `appendonly yes`**, để hết bộ nhớ thì báo lỗi thay vì xoá job, và khởi động lại không mất job.

## Hệ quả

- (+) Luồng đặt hàng không đổi chữ ký. Service chỉ thêm một lệnh ghi outbox trong transaction có sẵn.
- (+) Thử lại, backoff, hàng lỗi và job theo lịch (FR-PAY-07, đối soát ở PAY-04) dùng sẵn của BullMQ, không tự viết.
- (−) Máy dev và CI cần thêm Redis. Integration test dựng Redis bằng Testcontainers.
- (−) Email chậm hơn thời gian quét của relay, cỡ vài giây. Chấp nhận được với email thông báo.
- (−) Bảng outbox lớn dần; cần job dọn sự kiện đã chuyển (NTF-01).
- **Xem lại khi:** M6 không cần Redis cho cache, và vận hành Redis tốn công hơn lợi. Khi đó thử backend PostgreSQL của BullMQ: nhờ tầng `queues/` chỉ phải sửa một chỗ.
