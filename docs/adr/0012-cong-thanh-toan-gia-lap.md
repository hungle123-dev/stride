# ADR-0012: Cổng thanh toán giả lập, URL ký HMAC và webhook ký HMAC

- **Trạng thái:** Thay thế bởi [ADR-0013](0013-vnpay-sandbox.md) trước khi viết code cổng
- **Ngày:** 2026-12-23
- **Story:** PAY-01 (URL thanh toán), PAY-02 (cổng), PAY-03 (webhook)

## Bối cảnh

M5 có thanh toán online (FR-PAY-01 → 07). Các cổng ở Việt Nam (VNPay, MoMo, ZaloPay) đều làm theo cùng một mẫu:

- Shop chuyển khách sang trang của cổng bằng một URL có chữ ký.
- Cổng báo kết quả cho shop bằng webhook có chữ ký, và chuyển khách quay về trang của shop.
- Cổng có API tra cứu để shop đối soát.

Ràng buộc:

- Dự án là portfolio, không có hợp đồng với cổng thật.
- Test phải chạy được trên máy và trên CI, không cần mạng ra ngoài.
- NFR-12 đòi gửi trùng, gửi trễ, gửi sai thứ tự theo ý muốn, 20 lần liên tiếp.
- Trang quay về không bao giờ được tin là đã trả (BR-15). Chỉ webhook có chữ ký đúng hoặc kết quả tra cứu mới đổi trạng thái thanh toán.

## Các lựa chọn đã cân nhắc

1. **Sandbox của một cổng thật.**
   - (+) Giống production nhất.
   - (−) Cần đăng ký tài khoản; webhook cần URL công khai (tunnel), nên CI không chạy được.
   - (−) Không ép được cổng gửi trùng hay sai thứ tự để kiểm NFR-12.
2. **Route giả lập ngay trong API** (`/mock-pay`).
   - (+) Ít thành phần nhất.
   - (−) Webhook không đi qua mạng, ranh giới tin cậy giữa shop và cổng bị xoá nhoà. Test chữ ký kém thuyết phục.
   - (−) Code giả lập lẫn vào app thật.
3. **App riêng `apps/mock-gateway`**, nói chuyện với API qua HTTP như một cổng thật.
   - (+) Mô phỏng đủ ba bước: chuyển hướng, webhook, tra cứu.
   - (+) Có chế độ test gửi trùng, trễ, sai thứ tự, ký sai.
   - (−) Thêm một app phải chạy ở dev, E2E và CI.

## Quyết định

Chọn 3. Cổng giữ giao dịch trong bộ nhớ: khởi động lại là mất, đủ cho dev và test.

**URL thanh toán (PAY-01).**

- API trả `{PAYMENT_GATEWAY_URL}/pay?paymentId&orderCode&amount&expiresAt&returnUrl&signature`.
- `signature` là HMAC-SHA256 hex với khoá `PAYMENT_GATEWAY_SECRET`. Chuỗi được ký gồm các tham số còn lại, xếp theo tên, dạng `tên=giá trị` nối bằng `&`, chưa mã hoá URL.
- Cổng tính lại chữ ký và từ chối khi chữ ký sai hoặc đã quá `expiresAt`. Nhờ vậy khách không sửa được số tiền trên URL.
- API không lưu URL: gửi lại cùng `Idempotency-Key` thì tính lại, ra đúng chuỗi cũ.

**Webhook (PAY-03).**

- Cổng gửi `POST {PAYMENT_WEBHOOK_URL}` với body JSON `{ eventId, paymentId, status, amount, occurredAt }`.
- Header `X-Gateway-Timestamp` (giây Unix) và `X-Gateway-Signature`: HMAC-SHA256 hex của chuỗi `{timestamp}.{body thô}`.
- API từ chối khi chữ ký sai hoặc thời điểm ký lệch quá 5 phút (FR-PAY-02), xử lý mỗi `eventId` đúng một lần (FR-PAY-03), và trả 200 khi đã nhận.

**Tra cứu (PAY-04).** `GET {PAYMENT_GATEWAY_URL}/api/payments/{paymentId}`, ký như webhook với chuỗi `{timestamp}.{paymentId}`. Trả trạng thái hiện tại của giao dịch ở cổng.

**Chế độ test (PAY-02).** API riêng của cổng, chỉ bật ngoài production. Nó cho test bắt cổng gửi một kết quả nhiều lần, gửi trễ, gửi theo thứ tự đảo, hoặc ký bằng khoá sai.

## Hệ quả

- (+) Luồng thanh toán kiểm được trọn vẹn trên CI, kể cả NFR-12, không cần mạng ra ngoài.
- (+) Đổi sang cổng thật chỉ phải sửa cách ký và tên trường. Máy trạng thái (SRS mục 3.2), idempotency và đối soát giữ nguyên.
- (−) Thêm `apps/mock-gateway` vào dev (`pnpm dev`), E2E (INF-19) và CI.
- (−) Khoá HMAC dùng chung cho cả URL, webhook và tra cứu. Cổng thật thường cũng chỉ cấp một khoá cho mỗi shop.
- **Xem lại khi:** nối một cổng thật, hoặc cần lưu giao dịch của cổng qua lần khởi động lại.
