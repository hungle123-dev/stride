# 7. Job định kỳ & webhook thanh toán

> Hai nhóm câu hỏi hay bị "đào sâu" nhất ở vị trí backend, đặc biệt fintech/thương mại điện tử. STRIDE có cả hai: **job hết hạn đơn chờ thanh toán** (PAY-04, M5) và **IPN của VNPay** (PAY-01..03, M5).
> Lesson: G4.02 Webhook · G4.07 Locking · G4.12 Idempotency · G9.05 Pattern phân tán · [← Bản đồ](README.md)

## A. Job định kỳ

### `fixedRate` và `fixedDelay` khác nhau thế nào?  ·  ⏳ M5
- `fixedDelay`: khoảng cách từ lúc lần trước **kết thúc** đến lúc lần sau bắt đầu.
- `fixedRate`: khoảng cách giữa hai lần **bắt đầu**.
- `cron`: theo lịch (ví dụ 2 giờ sáng mỗi ngày); nhớ đặt múi giờ.
- **Chi tiết hay bị hiểu sai:** với scheduler mặc định (`ThreadPoolTaskScheduler`), **cùng một task không bao giờ chạy chồng lên chính nó trong một instance**. Lần chạy quá giờ thì lần sau bắt đầu ngay khi lần trước xong, không có hai lần chạy song song. STRIDE bật virtual thread nên Spring dùng `SimpleAsyncTaskScheduler`: ⏳ M5 viết test để kiểm chứng hành vi chồng lấn thay vì đoán.

### Job xử lý chưa xong thì lần chạy sau có xử lý trùng không?  ·  ⏳ M5
**Ý trả lời**
- Trong một instance: xem mục trên. Vấn đề thật là **nhiều instance** (blue-green ở M5, scale ngang ở M8): mỗi instance đều chạy job.
- Ba cách, từ đơn giản đến mạnh:

| Cách | Cơ chế | Ưu | Nhược |
|---|---|---|---|
| **Khóa cả job** (ShedLock) | Bảng `shedlock`: instance nào ghi được dòng khóa thì chạy; `lockAtMostFor` (instance chết thì khóa tự hết) và `lockAtLeastFor` (tránh instance khác chạy lại ngay do lệch đồng hồ) | Dễ, đủ cho job nhỏ | Chỉ 1 instance làm việc, không chia tải |
| **Nhận việc theo dòng** | `UPDATE … SET status = 'PROCESSING', claimed_by = :node, claimed_at = now() WHERE id IN (SELECT id … WHERE status = 'PENDING' ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING *` | Nhiều instance cùng làm, không giẫm chân; mỗi dòng chỉ một người nhận | Phải thu hồi dòng bị "nhận" mà instance chết (quá `claimed_at` + timeout thì trả về PENDING) |
| **Chuyển trạng thái có điều kiện** | Mỗi dòng: `UPDATE order SET status = 'EXPIRED' WHERE id = :id AND status = 'PENDING_PAYMENT'`; 0 dòng → đã có người xử lý | Đúng kể cả khi chạy trùng | Vẫn tốn công đọc trùng |

- Kết hợp tốt nhất: **nhận việc theo dòng** + **chuyển trạng thái có điều kiện** (idempotent ở bước cuối).

**Trong STRIDE:** ⏳ M5 job hết hạn đơn `PENDING_PAYMENT` (`platform/scheduling`); ⏳ M6 consumer sự kiện. Test: 3 "instance" (3 luồng) cùng chạy job trên 1.000 đơn → mỗi đơn hết hạn đúng 1 lần.

### Thời gian giữ khóa đặt bao lâu?  ·  ⏳ M5
- Không đặt "bằng thời gian chạy trung bình": job chạy lâu hơn trung bình là mất khóa giữa chừng → hai instance cùng chạy.
- `lockAtMostFor` = **lớn hơn hẳn thời gian chạy tối đa đo được** (ví dụ p99 × 2–3), và job phải xử lý theo lô nhỏ để không bao giờ chạm ngưỡng đó.
- Cách bền hơn: không dựa vào thời gian khóa để đảm bảo đúng; bước ghi cuối luôn có điều kiện (mục trên). Khóa chỉ để **tiết kiệm công**, không phải để **đảm bảo đúng**.

### Lô xử lý lấy bao nhiêu bản ghi?  ·  ⏳ M5
- Không "áng chừng 100". Tính: bộ nhớ cho một bản ghi × số bản ghi < giới hạn an toàn; thời gian xử lý một lô < khoảng chạy của job; số tham số của `IN (…)` có giới hạn (chia nhỏ).
- Đo bằng metric (thời gian mỗi lô, số dòng còn tồn) và chỉnh.

## B. Webhook từ bên thứ ba (IPN VNPay)

### Bên thứ ba gọi webhook; mình xử lý xong nhưng họ không nhận được phản hồi và gọi lại. Xử lý thế nào?  ·  ⏳ M5
**Ý trả lời**
- Webhook luôn là **ít nhất một lần**: phải **idempotent**.
- Khóa idempotency tự nhiên: **mã giao dịch của nhà cung cấp** → ràng buộc `UNIQUE` trong DB; lần sau thấy đã xử lý thì trả lại kết quả cũ (VNPay có mã phản hồi riêng cho "đơn đã được xác nhận").
- Chuyển trạng thái có điều kiện: `UPDATE payment SET status = 'SUCCEEDED' WHERE id = ? AND status = 'PENDING'`.

### Mình xử lý lỗi (DB chết, bug) thì sao?  ·  ⏳ M5
- Không trả "thành công" khi chưa ghi bền: trả lỗi để nhà cung cấp gửi lại theo lịch retry của họ.
- Tốt hơn: **inbox** — ghi nguyên văn webhook vào bảng ngay khi nhận (sau khi kiểm chữ ký), trả 2xx, rồi xử lý bất đồng bộ có retry giới hạn; vượt số lần → đánh dấu lỗi và **cảnh báo** người vận hành.

### Khách đã trả tiền nhưng webhook không bao giờ tới. Phát hiện thế nào?  ·  ⏳ M5
- Không bao giờ tin hoàn toàn vào webhook: **chủ động hỏi lại**. Job quét giao dịch `PENDING` quá X phút → gọi API tra cứu của nhà cung cấp → cập nhật theo kết quả.
- **Đối soát** (reconciliation) hằng ngày: so danh sách giao dịch của nhà cung cấp với DB; lệch thì cảnh báo.
- Metric và cảnh báo: số giao dịch `PENDING` quá lâu, tỉ lệ webhook lỗi.

**Trong STRIDE:** đây chính là PAY-04 — job hết hạn đơn **hỏi trạng thái VNPay trước khi hủy**; IPN đến muộn sau khi đơn đã hủy → tự động hoàn tiền ([ARCHITECTURE §7.3–7.4](../architecture/ARCHITECTURE.md)).

### Khách chuyển thiếu, thừa, sai nội dung, hoặc giả mạo webhook?  ·  ⏳ M5
- **Kiểm chữ ký trước khi parse** (HMAC SHA-512 với VNPay); sai → từ chối, không xử lý gì.
- **So số tiền** với số tiền đơn đã lưu, không tin số tiền trong request để tính tiền; lệch → không xác nhận tự động, đánh dấu cần xử lý tay.
- Tiền là `long` VND, so sánh chính xác (xem [Java core](01-java-core.md)).
- Không bao giờ để client tự báo "đã trả tiền"; trang return URL chỉ để **hiển thị**, căn cứ là IPN + tra cứu.
