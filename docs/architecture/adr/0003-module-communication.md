# ADR-0003: Giao tiếp giữa module: API công khai đồng bộ + integration event qua outbox

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: US-03, US-04, LOY-03, ORD-13

## Bối cảnh
Có hai kiểu tương tác giữa module:
- **Cần câu trả lời ngay**: ordering hỏi catalog giá, hỏi inventory còn hàng không.
- **Thông báo "đã xảy ra"**: đơn đã đặt → gửi email; đơn đã giao → cộng điểm. Việc này **không được mất** nhưng **không cần chạy trong transaction** của người phát.
- Spring Modulith coi cả "gọi `api`" lẫn "nghe event" là phụ thuộc, và không cho phép vòng phụ thuộc giữa các module.

Nếu ghi DB rồi publish event trực tiếp (dual write) thì crash giữa hai bước sẽ làm mất event (bài [G9.05 §2](../../../../LearningSE/Lessons/gd9-system-design/05-pattern-phan-tan.md)).

## Các phương án
| Phương án | Nhược |
|---|---|
| Chỉ gọi đồng bộ | Ordering phải biết mọi bên quan tâm; vòng phụ thuộc |
| `@TransactionalEventListener(AFTER_COMMIT)` thuần | Mất event nếu crash sau commit |
| **Spring Modulith event publication registry** (outbox trong DB) + `@ApplicationModuleListener` | Thêm bảng `event_publication`; listener phải idempotent |
| Kafka/RabbitMQ ngay từ đầu | Thêm hạ tầng khi chưa có nhu cầu tách tiến trình |

## Quyết định
- **Đồng bộ**: qua `<module>.api.<Module>Api`, gọi từ `adapter.out.<module>` của module gọi.
- **Bất đồng bộ**: integration event (record trong `<module>.api.event`) publish trong transaction → được lưu vào `event_publication` → giao sau commit cho `@ApplicationModuleListener` → có retry, đánh dấu hoàn tất.
- **M6**: externalize integration event ra RabbitMQ (Spring Modulith hỗ trợ) khi có worker riêng hoặc consumer ngoài.
- Listener phải idempotent (lưu `eventId` đã xử lý, hoặc thao tác tự nhiên idempotent).
- **Hướng:** event chỉ chảy từ module upstream xuống module downstream "lá" (`notification`, `loyalty`…). Việc upstream phải làm khi đơn thay đổi (xóa giỏ, nhả tồn kho, hoàn voucher, hoàn tiền) do `ordering` gọi đồng bộ qua port, không dùng event, để đồ thị phụ thuộc không có vòng ([ARCHITECTURE §5.3](../ARCHITECTURE.md)).

## Hệ quả
- (+) Không mất event; không cần thêm broker ở MVP.
- (−) Nhất quán sau (eventual consistency) cho các phản ứng phụ (giỏ có thể còn vài trăm ms sau khi đặt).
- (−) Phải giám sát số event chưa hoàn tất (bản ghi chưa có `completion_date` trong `event_publication`); bật gửi lại event dở dang khi khởi động (`spring.modulith.events.republish-outstanding-events-on-restart`).

## Xem lại khi
Cần consumer ngoài tiến trình, hoặc thông lượng event > 500/giây.
