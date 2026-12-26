# ADR-0024: Cổng thanh toán đứng sau một interface

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** PAY-12

## Bối cảnh

Module đơn hàng gọi thẳng hàm của VNPay và đọc cả tên trường, mã trả lời của VNPay. Thêm một cổng khác (Stripe, MoMo) thì phải sửa luật đặt hàng và đối soát.

## Quyết định

`modules/payment/models/gateway.ts` khai `PaymentGateway` với đúng hai việc đơn hàng cần: tạo link trả tiền và tra cứu một giao dịch, bằng VND và kết quả của Stride. Adapter VNPay (`infra/vnpay-gateway.ts`) lo chữ ký, đơn vị tiền và mã trả lời. Cổng đang dùng chọn ở một dòng trong `payment/index.ts`.

Thông báo của cổng (IPN, webhook) không nằm trong interface: mỗi cổng gọi một đường riêng và đòi câu trả lời riêng, nên adapter nào tự nhận của cổng đó rồi giao `GatewayResult` cho `settlePayment`.

Không viết sẵn adapter chưa dùng.

## Hệ quả

- (+) Thêm cổng mới là thêm một adapter, một route nhận thông báo, và một cột `provider` ở `payments` khi chạy hai cổng cùng lúc.
- (−) Interface mới chỉ có một cài đặt; cổng thứ hai có thể buộc nó đổi (ví dụ cổng cần gọi mạng để tạo link thì `checkoutUrl` phải thành bất đồng bộ).
