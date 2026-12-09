# Bản đồ phỏng vấn

> Mục đích: **mỗi câu phỏng vấn hay gặp đều trỏ được tới code của chính STRIDE.** Khi trả lời, đừng chỉ nói lý thuyết: nói "trong dự án của tôi, ở chỗ X, tôi gặp vấn đề Y, chọn cách Z vì…".
> Liên quan: [ROADMAP](../roadmap/ROADMAP.md) (cột "Góc phỏng vấn") · [Lessons](../../../LearningSE/Lessons/README.md)

## Cách dùng
1. **Trước mỗi mốc:** đọc các câu có trạng thái ⏳ của mốc đó, để khi code biết mình đang "chứng minh" điều gì.
2. **Sau mỗi mốc:** đổi ⏳ thành ✅, điền đường dẫn code và con số đo được (ví dụ p95, số lần retry). Thêm câu chuyện vào [§3](#3-câu-chuyện-để-kể-star).
3. **Ôn tập:** che phần "Ý trả lời", tự nói thành tiếng trong 1–2 phút, rồi mở code ra đối chiếu.

Trạng thái: ✅ đã có code để chỉ · ⏳ sẽ có ở mốc ghi kèm · 📖 chỉ lý thuyết (dự án không cần, nhưng hay bị hỏi)

## 1. Các chủ đề

| # | Chủ đề | Câu hỏi tiêu biểu | Mốc chính |
|---|---|---|---|
| 1 | [Java core](01-java-core.md) | `equals`/`hashCode`, record, immutability, `HashMap` bên trong, exception, generics | M1 ✅, M3 |
| 2 | [OOP & thiết kế](02-oop-design.md) | 4 tính chất OOP, SOLID, pattern, DI, DDD, hexagonal | M1 ✅, M3, M4 |
| 3 | [Concurrency](03-concurrency.md) | Race condition, `synchronized`/lock, `ConcurrentHashMap`, virtual thread, `ThreadLocal` | M1 ✅, M4, M8 |
| 4 | [Database](04-database.md) | Index, query plan, N+1, transaction, isolation, **optimistic / pessimistic locking**, deadlock | M1 ✅, M2, M4 |
| 5 | [Spring](05-spring.md) | IoC, bean, proxy, **bẫy `@Transactional`**, xử lý lỗi, filter | M1 ✅, M4 |
| 6 | [API & hệ phân tán](06-api-distributed.md) | REST, **idempotency**, retry, outbox, cache, rate limit, circuit breaker | M1 ✅, M4–M8 |
| 7 | [Job định kỳ & webhook thanh toán](07-jobs-webhooks.md) | `fixedRate`/`fixedDelay`, job chạy trên nhiều instance, thời gian giữ khóa, webhook gọi lại nhiều lần, webhook không tới, đối soát | M5, M6 |
| 8 | [Viết SQL tay](08-sql.md) | JOIN (self-join, `ON` và `WHERE`), **bẫy `NOT IN` với NULL**, `GROUP BY`/`HAVING`, window function (top N mỗi nhóm), CTE đệ quy | M1 ✅ (chạy trên dữ liệu thật), M2, M4 |
| 9 | [Message queue](09-message-queue.md) | Kafka (partition, offset, consumer group), RabbitMQ (exchange, ack, DLQ), at-least-once, poison message, vì sao STRIDE chưa dùng broker | M1 (quyết định), M6 |
| 10 | [Java core (phần 2)](10-java-core-2.md) | String immutable và string pool, bẫy cache `Integer`, tham trị, interface và abstract class, Stream, `Optional`, collections, JIT và class loader | M1 ✅ |

## 2. Theo mốc: làm xong mốc nào thì trả lời được gì

| Mốc | Trả lời tự tin được |
|---|---|
| **M1** ✅ | Record và immutability (`CategoryNodeResult`); vì sao tiền dùng `long`; dựng cây O(n) bằng `HashMap`; `ThreadLocal`/MDC; hexagonal và DI không cần Spring; CQRS; cách Spring xử lý exception; Docker multi-stage; CI; **viết SQL tay** (JOIN, `NOT IN` với NULL, window, CTE đệ quy trên bảng `category`); String, `Optional`, Stream, collections |
| **M2** | Index B-tree / GIN, đọc `EXPLAIN ANALYZE`, **N+1** (demo và sửa), cache-aside với Redis, phân trang offset và keyset |
| **M3** | SOLID (OCP qua `sealed interface`), Strategy, TDD |
| **M4** | **Transaction, isolation level, lost update, optimistic / pessimistic / conditional update, deadlock**, idempotency key, State pattern, hash mật khẩu, JWT |
| **M5** | Webhook idempotent, retry + backoff, circuit breaker, blue-green deploy |
| **M6** | Outbox, consumer idempotent, at-least-once, **RabbitMQ** (ack, DLQ), logging / metrics / tracing |
| **M7** | OWASP, OAuth2/OIDC, RBAC, rate limit |
| **M8** | Scale ngang, hàng đợi ảo, Redis cho hot key, load test 1.000 rps |

## 3. Câu chuyện để kể (STAR)

Nhà tuyển dụng nhớ câu chuyện hơn định nghĩa, và sẽ **đào sâu** đúng vào câu chuyện đó: chuẩn bị cả các tình huống lỗi xung quanh. Mỗi câu chuyện: **Tình huống → Nhiệm vụ → Hành động → Kết quả (có số)**.

| # | Câu chuyện | Mốc | Trạng thái |
|---|---|---|---|
| S1 | **Spring nuốt mất `code` của lỗi.** Lỗi 404/405 không có `code`/`traceId`. Debug thì thấy Spring truyền `body = null` vào `handleExceptionInternal` và chỉ tạo `ProblemDetail` bên trong `super`. Sửa bằng cách gắn `code` *sau* khi gọi `super`; viết `ProblemDetailsIT` để khóa lại hành vi. Bài học: đọc source framework thay vì đoán | M1 | ✅ |
| S2 | **Bỏ recursive CTE.** Cây danh mục ~100 dòng: SQL đệ quy khó đọc mà Java vẫn phải ghép cây. Đổi sang một SELECT phẳng + ghép O(n) bằng `HashMap`. Bài học: chọn giải pháp theo kích thước dữ liệu thật; nói được khi nào recursive mới đáng | M1 | ✅ |
| S3 | **Đọc qua aggregate làm hỏng trang khách.** Menu đọc qua aggregate nên một dòng dữ liệu xấu làm mọi khách nhận 422. Tách read model (CQRS): luật cây chỉ chạy khi ghi | M1 | ✅ |
| S4 | **100 request tranh 1 đôi giày.** So sánh 3 cách giữ tồn kho, có số p95/p99, số retry, số deadlock | M4 | ⏳ |
| S5 | **Bấm "Đặt hàng" 2 lần.** Idempotency key lưu cùng transaction với đơn; trả lại đúng response cũ | M4 | ⏳ |
| S6 | **N+1 làm trang danh sách chậm.** Đo số câu SQL trước và sau khi sửa | M2 | ⏳ |
| S7 | **IPN VNPay đến muộn sau khi đơn đã hết hạn** → hoàn tiền tự động | M5 | ⏳ |
| S8 | **Job hết hạn đơn chạy trên 2 instance khi blue-green.** Nhận việc bằng `FOR UPDATE SKIP LOCKED` + chuyển trạng thái có điều kiện; test 3 luồng trên 1.000 đơn → mỗi đơn hết hạn đúng 1 lần | M5 | ⏳ |

## 4. Mẫu khi thêm câu hỏi

```markdown
### <Câu hỏi>  ·  ✅ M1 | ⏳ M4 | 📖
**Ý trả lời**
- 3–5 ý ngắn, có từ khóa chính xác.
**Trong STRIDE:** [File.java](đường-dẫn) — làm gì, vì sao chọn vậy.
**Hỏi tiếp có thể gặp:** câu hỏi đào sâu → ý trả lời ngắn.
```
