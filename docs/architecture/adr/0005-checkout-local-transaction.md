# ADR-0005: Checkout trong một transaction cục bộ (MVP)

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: US-03, CHK-09, NFR-03

## Bối cảnh
PlaceOrder chạm vào nhiều context: ordering (tạo đơn), inventory (giữ hàng), promotion (dùng voucher), payment (khởi tạo giao dịch), shopping (xóa giỏ), cùng bảng idempotency của ordering. Luật DDD "một transaction một aggregate" gợi ý dùng saga. Nhưng mọi module nằm chung một PostgreSQL (ADR-0001).

## Các phương án
| Phương án | Ưu | Nhược |
|---|---|---|
| **Một transaction cục bộ, gọi `api` đồng bộ** | Nguyên tử, đơn giản, dễ test | Khóa vào chung một DB; vi phạm có chủ đích luật "một aggregate" |
| Saga orchestration + outbox | Sẵn sàng tách service | Trạng thái trung gian, phải có bù trừ, phức tạp gấp nhiều lần khi chưa cần |

## Quyết định
Ở MVP, `PlaceOrderService` chạy trong một transaction: idempotency → giá → voucher → `Order.place` → reserve (+ commit nếu COD) → redeem → khởi tạo payment → xóa giỏ → save ([ARCHITECTURE §7.1](../ARCHITECTURE.md)). Khởi tạo payment VNPay chỉ là ký URL ở local, không gọi mạng, nên không kéo dài transaction. Thanh toán online là bất đồng bộ (redirect + IPN), xử lý bằng trạng thái `PENDING_PAYMENT` + reservation có hạn (một saga tự nhiên, rất ngắn).

## Hệ quả
- (+) Không có trạng thái "nửa vời" khi lỗi.
- (−) Không tách được inventory hay promotion ra service mà không viết lại luồng này.
- Đây là **nợ kỹ thuật có chủ đích (TD-1)**: M8 tách `payment`, chuyển sang saga orchestration + outbox. Phần domain không đổi; chỉ thay service điều phối và adapter.

## Xem lại khi
Tách bất kỳ module nào trong luồng checkout ra tiến trình riêng.
