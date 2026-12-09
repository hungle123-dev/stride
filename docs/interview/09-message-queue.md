# 9. Message queue (Kafka, RabbitMQ)

> STRIDE **chưa dùng** message broker ở MVP: modular monolith, sự kiện chạy trong tiến trình qua Spring Modulith (outbox); RabbitMQ được thêm ở M6 (ADR-0003). Phần này để trả lời được câu hỏi về Kafka/RabbitMQ (rất hay gặp trong JD microservice) và **giải thích được vì sao mình chưa cần** — câu trả lời đó cũng được chấm điểm.
> Lesson: G4.11 Message queue · G9.05 Pattern phân tán · [← Bản đồ](README.md) · Liên quan: [06](06-api-distributed.md), [ADR-0003](../architecture/adr/0003-module-communication.md)

## 1. Vì sao dùng message queue?  ·  📖
- **Tách thời gian**: bên gửi không chờ bên nhận (gửi email sau khi đặt hàng không làm chậm checkout).
- **Tách hệ thống**: bên gửi không biết có bao nhiêu bên nhận.
- **Hấp thụ đỉnh tải**: hàng đợi đệm, consumer xử lý theo sức.
- Cái giá: thêm một hệ thống phải vận hành; **nhất quán sau cùng** (eventual consistency); khó debug; phải xử lý trùng, mất thứ tự, message lỗi.

## 2. Kafka  ·  📖
| Khái niệm | Ý |
|---|---|
| Topic, partition | Topic chia thành nhiều partition; mỗi partition là một **log chỉ ghi thêm**, có thứ tự |
| Key | Message cùng key vào cùng partition → **thứ tự chỉ đảm bảo trong một partition** (ví dụ key = `orderId` để mọi sự kiện của một đơn theo đúng thứ tự) |
| Offset | Vị trí đọc của consumer trong partition; consumer tự lưu (commit) offset |
| Consumer group | Mỗi partition chỉ giao cho **một** consumer trong group → số consumer làm việc thật ≤ số partition. Nhiều group = nhiều bên cùng đọc toàn bộ |
| Rebalance | Thêm/bớt consumer thì partition được chia lại; trong lúc đó tạm ngừng đọc |
| Retention | Message giữ theo thời gian/dung lượng, **không xóa khi đã đọc** → đọc lại được (replay) |
| Replication | Mỗi partition có leader và follower; `acks=all` + `min.insync.replicas` để không mất khi broker chết |

## 3. RabbitMQ  ·  📖
- Producer gửi vào **exchange**, exchange định tuyến tới **queue** theo binding: `direct` (theo routing key), `topic` (theo mẫu), `fanout` (tới mọi queue), `headers`.
- Consumer **ack** sau khi xử lý xong; `nack`/hết hạn → gửi lại hoặc vào **dead-letter exchange**.
- `prefetch` giới hạn số message chưa ack mà một consumer giữ (chống dồn việc).
- Message bị **xóa sau khi ack** (khác Kafka).

### Kafka hay RabbitMQ?
| | Kafka | RabbitMQ |
|---|---|---|
| Mô hình | Log phân tán, đọc lại được | Hàng đợi, xóa khi xử lý xong |
| Mạnh ở | Thông lượng rất cao, event streaming, nhiều bên đọc, replay | Định tuyến linh hoạt, hàng đợi công việc, độ trễ thấp |
| Thứ tự | Theo partition | Theo queue (một consumer) |

## 4. Đảm bảo giao nhận  ·  📖
| Mức | Cách đạt | Rủi ro |
|---|---|---|
| At-most-once | Commit offset **trước** khi xử lý | Mất message nếu xử lý lỗi |
| **At-least-once** | Commit offset **sau** khi xử lý | **Trùng** message → consumer phải idempotent |
| Exactly-once | Kafka transaction + idempotent producer, chỉ trong phạm vi Kafka → Kafka | Ra ngoài Kafka (ghi DB, gọi API) thì vẫn cần idempotent ở consumer |

**Câu trả lời thực tế:** chọn at-least-once + **consumer idempotent** (lưu ID message đã xử lý cùng transaction với nghiệp vụ, hoặc thao tác tự idempotent). Đây đúng là cách STRIDE xử lý IPN VNPay ([07](07-jobs-webhooks.md)) và consumer sự kiện ở M6.

## 5. Các tình huống hay bị hỏi  ·  📖
| Tình huống | Cách xử lý |
|---|---|
| **Ghi DB rồi gửi message, một trong hai lỗi** | Outbox: ghi sự kiện vào bảng cùng transaction; tiến trình khác gửi đi ([06](06-api-distributed.md)) |
| Message lỗi mãi (poison message) chặn cả partition | Retry giới hạn (có backoff, có thể qua retry topic) → vượt ngưỡng thì vào **DLQ** + cảnh báo; không retry vô hạn |
| Consumer chậm, lag tăng | Thêm partition + consumer; xử lý theo lô; tìm nút cổ chai ở DB/API phía sau; theo dõi metric consumer lag |
| Cần đúng thứ tự cho một thực thể | Cùng key → cùng partition; consumer xử lý tuần tự trong partition |
| Xử lý xong nhưng chưa kịp commit offset thì consumer chết | Message được giao lại → idempotent |
| Thay đổi định dạng message | Có version trong schema; chỉ thêm field (tương thích ngược); schema registry |

## 6. Trong STRIDE  ·  ✅ M1 (quyết định), ⏳ M6
- **Vì sao chưa dùng Kafka** ([ADR-0003](../architecture/adr/0003-module-communication.md)): một ứng dụng, một database, một người vận hành. Sự kiện giữa các module chạy trong tiến trình; **Spring Modulith event publication registry** lưu sự kiện cùng transaction (chính là outbox) và gửi lại nếu listener lỗi.
- Ranh giới đã sẵn sàng: integration event nằm trong `<module>.api.event`, có version. Spring Modulith **externalize** được sự kiện ra Kafka/RabbitMQ mà không phải sửa domain.
- ⏳ M6: theo ADR-0003, externalize integration event ra **RabbitMQ** khi có worker riêng hoặc consumer ngoài → lúc đó §3–§5 có code thật (ack, DLQ, retry). Consumer idempotent (`notification`, `loyalty`): test gửi cùng sự kiện 2 lần → chỉ xử lý 1 lần.

**Câu nói gọn khi phỏng vấn:** "Tôi chọn outbox trong tiến trình vì quy mô hiện tại chưa cần broker; tôi thiết kế sự kiện có version và consumer idempotent, nên khi chuyển sang Kafka chỉ đổi chỗ gửi, không đổi nghiệp vụ."
