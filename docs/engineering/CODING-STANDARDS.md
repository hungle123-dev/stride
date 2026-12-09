# Coding Standards

> Cấu trúc package, luật phụ thuộc và đặt tên theo tầng: xem [CODE-STRUCTURE.md](../architecture/CODE-STRUCTURE.md) (tài liệu chuẩn). File này chỉ nói về **cách viết code** bên trong từng file.
> Căn cứ: bài [G1.08 Clean code](../../../LearningSE/Lessons/gd1-cong-cu/08-clean-code.md), [G3.01 Nguyên lý](../../../LearningSE/Lessons/gd3-thiet-ke/01-nguyen-ly.md), [G1.09 Refactoring](../../../LearningSE/Lessons/gd1-cong-cu/09-refactoring.md).

## 1. Ngôn ngữ & công cụ
- **Java 25** (LTS): dùng `record`, `sealed`, pattern matching cho `switch`, `var` khi kiểu đã rõ ở vế phải.
- Format tự động: **Spotless + palantir-java-format**, chạy ở `./mvnw verify` (fail nếu sai format). Không tranh luận về format khi review.
- Static analysis: Error Prone (M1), SpotBugs + PMD (M4), SonarCloud (M5).
- Code, comment, tên: tiếng Anh. Thông báo lỗi cho người dùng (`ErrorCode.message()`): tiếng Việt.

## 2. Domain
- Không có setter. Thay đổi trạng thái qua **hành vi có tên nghiệp vụ** (`order.cancelByCustomer(...)`, không phải `order.setStatus(...)`).
- Hai cách tạo đối tượng: **factory kiểm luật** (`Order.place(...)`) và **`reconstitute(...)`** chỉ dành cho persistence adapter.
- Value object = `record`, tự kiểm trong compact constructor, bất biến; collection bên trong luôn `List.copyOf`.
- Không có `null` trong domain: field có thể không có giá trị → `Optional` ở getter hoặc kiểu riêng (`Sale` có/không).
- Thời gian **luôn được truyền vào** (`Instant now`) → domain không gọi `Instant.now()`.
- Lombok: **cấm** trong `domain`, `application`, `api`, `sharedkernel` (Checkstyle kiểm, vì Lombok không để lại dấu vết trong bytecode để ArchUnit thấy). Ở `adapter`/`config` chỉ dùng `@Getter`, `@Setter` (JPA entity), `@RequiredArgsConstructor`, `@Slf4j`; không dùng `@Data`/`@EqualsAndHashCode` trên JPA entity. Lý do: [TECH-STACK §2](../architecture/TECH-STACK.md).

## 3. Application
- Service làm đúng: tải → gọi domain → lưu → phát event → trả result. **Không có `if` nghiệp vụ.**
- Mỗi use case ghi một class; use case đọc gom vào `*QueryService`.
- Command là record, kiểm `null` ở constructor; không nhận kiểu HTTP hay JPA.

## 4. Adapter
- Controller ≤ ~5 dòng mỗi endpoint. Không `try/catch` lỗi nghiệp vụ (handler chung lo).
- Request DTO: Bean Validation (`@NotBlank`, `@Size`, `@Pattern`) + `toCommand()`. Response DTO: `static from(result)`.
- JPA entity: `protected` no-args constructor; quan hệ `LAZY`; không có `toString`/`equals` dựa trên quan hệ.
- Gọi HTTP ra ngoài: `RestClient` có **timeout** (connect 2 s, read 5 s), retry có backoff chỉ cho thao tác idempotent, circuit breaker (Resilience4j, từ M5 khi tích hợp VNPay).

## 5. Lỗi
- Lỗi nghiệp vụ: exception riêng kế thừa từ `DomainException`, có `ErrorCode` của module.
- Lỗi lập trình: `IllegalArgumentException` / `IllegalStateException`.
- Không nuốt exception; không `catch (Exception e)` trừ ở handler chung và job (log + metric).

## 6. Logging (từ M6 đầy đủ)
- SLF4J, placeholder `{}`; log **sự kiện nghiệp vụ** ở service (`Order placed: id={}, total={}`), không log trong domain.
- Không log PII (SĐT, địa chỉ, email đầy đủ), token, chữ ký. Email che dạng `m***@gmail.com`.
- Mức: `ERROR` = cần người xử lý · `WARN` = bất thường nhưng đã tự xử lý · `INFO` = sự kiện nghiệp vụ · `DEBUG` = chi tiết kỹ thuật.

## 7. Database & migration
- Flyway `V<n>__<việc>.sql` trong `db/migration/<module>`; **không sửa** migration đã merge.
- Mọi thay đổi schema phải tương thích ngược ít nhất một phiên bản (expand → migrate → contract) để deploy không downtime (M5).
- Mọi truy vấn danh sách có index phù hợp; kiểm bằng `EXPLAIN ANALYZE` trong PR khi thêm truy vấn mới (bài G4.05).

## 8. Comment
- Comment giải thích **vì sao**, không giải thích **cái gì**. Gắn ID yêu cầu ở chỗ thực thi luật: `// BR-04: COD limit`.
- Javadoc bắt buộc cho `port.in`, `port.out`, `api`, vì đó là hợp đồng.
