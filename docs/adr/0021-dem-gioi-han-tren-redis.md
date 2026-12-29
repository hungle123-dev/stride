# ADR-0021: Đếm giới hạn tần suất trên Redis

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** INF-39

## Bối cảnh

Trước đây có hai bộ đếm: giới hạn chung theo IP nằm trong bộ nhớ của tiến trình API, giới hạn đăng nhập nằm ở bảng `rate_limits` trong PostgreSQL. Hai bản API thì bản nào đếm riêng bản ấy (chặn NFR-15), và mỗi lần thử mật khẩu là một lần ghi vào database chính.

## Các lựa chọn đã cân nhắc

1. **Chuyển cả hai vào PostgreSQL.** Không thêm phụ thuộc, nhưng mọi request đều ghi database.
2. **Redis của hàng đợi.** Đã chạy sẵn, `noeviction` nên bộ đếm không bị xoá lặng lẽ.
3. **Một Redis riêng cho bộ đếm.** Tách được tải, nhưng thêm một dịch vụ khi chưa có số đo nào đòi.

## Quyết định

Chọn 2, với một hàm `hit()` dùng chung (`shared/infra/rate-counter.ts`):

- Cửa sổ cố định, đọc và tăng trong một script Lua, thời điểm do API truyền vào.
- **Redis hỏng thì đếm trong bộ nhớ** của tiến trình, tối đa 10.000 khoá. Kết nối chỉ chờ 200 ms. API không phụ thuộc Redis để khởi động hay phục vụ.
- IPv6 gộp theo /64.

Phần "API không kết nối Redis" của [ADR-0011](0011-outbox-va-hang-doi-bullmq.md) không còn đúng. API vẫn không chạm hàng đợi và SMTP (luật `api-never-reaches-queue-or-smtp`).

## Hệ quả

- (+) Nhiều bản API dùng chung một giới hạn; database chính bớt một đường ghi.
- (−) Lúc Redis hỏng, giới hạn nới thành `max` × số bản API, và đếm lại từ 0.
- (−) Trần theo email (100 lần một giờ) cho phép kẻ xấu cố tình làm chủ tài khoản tạm không đăng nhập được. Trần đặt cao, và đặt lại mật khẩu thì xoá bộ đếm.
- Bảng `rate_limits` không còn dùng, bỏ ở đợt sau.

## Đo dung lượng khoá (2026-12-28)

Người có dải IPv6 rộng hơn /64 đổi được khoá giới hạn, và đăng nhập bằng email ngẫu nhiên tạo nhiều khoá trên Redis `noeviction` 128 MB dùng chung với BullMQ. Đo trên `redis:8-alpine` với 100.000 khoá dạng thật: khoảng **150 byte mỗi khoá**.

Một nguồn bị chặn ở 300 request mỗi phút tạo nhiều nhất khoảng 36.000 khoá sống trong một giờ, tức chừng 5 MB. Muốn làm đầy 128 MB phải giữ hơn 20 nguồn /64 chạy hết tốc độ suốt một giờ.

**Giữ nguyên.** Xem lại (chuyển bộ đếm sang Redis cache, hoặc thêm trần theo /48) khi RAM của Redis hàng đợi tăng bất thường hoặc khi thấy request dồn từ nhiều dải IPv6.

Bổ sung (2026-12-30): giới hạn số việc chạy cùng lúc (băm mật khẩu, mua ở đợt mở bán) cũng đếm ở Redis này, để nhiều bản API cùng tuân một con số (`shared/infra/shared-limiter.ts`). Mỗi chỗ là một phần tử của sorted set, tự hết hạn sau 30 giây nên tiến trình chết không giữ chỗ mãi. Hàng chờ vẫn của từng tiến trình. Redis hỏng thì mỗi bản tự giữ phần `giới hạn / API_INSTANCES`.

Bộ ngắt mạch VNPay không đưa lên Redis: chỉ job đối soát của worker dùng, mà worker có một bản. Thêm worker thứ hai thì xét lại.
