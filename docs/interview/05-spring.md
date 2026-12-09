# 5. Spring

> Lesson: G3.02 Dependency injection · G4.03 Spring Boot · [← Bản đồ](README.md)

### IoC container, bean, scope  ·  ✅ M1
- Container tạo và nối các bean; mặc định **singleton** (một instance cho cả app) → bean không được giữ trạng thái theo request.
- Khai báo bean: `@Component` (quét package) hoặc `@Bean` trong `@Configuration` (dùng cho class không muốn dính Spring).
- **Trong STRIDE:** adapter dùng `@Component`; service lõi là Java thuần, tạo bằng `@Bean` trong [CatalogConfig.java](../../backend/src/main/java/com/stride/catalog/config/CatalogConfig.java). `proxyBeanMethods = false` vì các `@Bean` không gọi nhau → khởi động nhanh hơn.

### Spring proxy và các bẫy của `@Transactional`  ·  ⏳ M4
**Ý trả lời**
- `@Transactional`, `@Cacheable`, `@Async` chạy nhờ **proxy** bọc quanh bean.
- **Gọi nội bộ** (`this.otherMethod()`) đi thẳng vào object, không qua proxy → annotation **không có tác dụng**.
- Mặc định chỉ rollback với `RuntimeException` và `Error`; checked exception thì commit (trừ khi `rollbackFor`).
- Bắt exception rồi nuốt bên trong → transaction vẫn commit.
- Propagation: `REQUIRED` (mặc định, dùng chung), `REQUIRES_NEW` (tạm dừng cái cũ, mở cái mới: ví dụ ghi log kiểm toán không bị rollback theo).
- `readOnly = true`: gợi ý tối ưu (Hibernate không dirty-check), không phải cơ chế bảo mật.
- Gọi HTTP bên ngoài **bên trong** transaction → giữ kết nối DB lâu, cạn pool.

**Trong STRIDE:** ⏳ M4 `PlaceOrderService`: transaction đặt ở application service, không đặt ở controller hay repository; test chứng minh lỗi ở bước cuối thì tồn kho được trả lại.

### Spring xử lý exception thế nào?  ·  ✅ M1
- `DispatcherServlet` → `HandlerExceptionResolver` → `@ExceptionHandler` trong `@ControllerAdvice`.
- `ResponseEntityExceptionHandler` có sẵn handler cho lỗi của Spring MVC (400, 404, 405…), trả RFC 9457 Problem Details.
- **Trong STRIDE:** [ProblemDetailsHandler.java](../../backend/src/main/java/com/stride/platform/web/ProblemDetailsHandler.java). Câu chuyện S1: `body` bị `null` trước khi gọi `super`, nên phải gắn `code` **sau** `super`; phải tắt `spring.mvc.problemdetails` để handler của Boot không chen vào.

### Filter và interceptor khác gì nhau?  ·  ✅ M1
- **Filter** (Servlet): chạy trước `DispatcherServlet`, thấy mọi request (kể cả static, lỗi). Hợp cho request id, CORS, nén.
- **Interceptor** (Spring MVC): chạy quanh controller, biết handler nào được gọi.
- **Trong STRIDE:** [RequestIdFilter.java](../../backend/src/main/java/com/stride/platform/web/RequestIdFilter.java) chạy đầu tiên (`HIGHEST_PRECEDENCE`), lấy `X-Request-Id` từ Nginx hoặc tự sinh.

### Spring Boot auto-configuration  ·  ✅ M1
- `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`: có thư viện trên classpath và chưa có bean thì Boot tự tạo.
- Muốn thay: khai báo bean của mình hoặc tắt bằng property (như `spring.mvc.problemdetails.enabled: false`).

### JPA hay JDBC?  ·  ✅ M1, ⏳ M2
- JPA: hợp cho ghi aggregate (dirty checking, `@Version`); dễ dính N+1, lazy loading ngoài transaction (`open-in-view: false` để lộ lỗi sớm).
- `JdbcClient`: hợp cho đọc (SQL rõ ràng, trả thẳng DTO).
- **Trong STRIDE:** ghi bằng JPA (từ M2), đọc bằng `JdbcClient` ([CategoryTreeJdbcReadModel.java](../../backend/src/main/java/com/stride/catalog/adapter/out/persistence/CategoryTreeJdbcReadModel.java)).

### Vì sao tách entity JPA khỏi domain model? Có tốn công không?  ·  ✅ M2
**Ý trả lời**
- Hai thứ đổi vì hai lý do: bảng đổi vì lưu trữ (cột, `@Version`, index), domain đổi vì luật nghiệp vụ. Gộp làm một thì domain phải có constructor rỗng, setter, annotation JPA, và luật bị kéo theo hình dạng bảng.
- Hexagonal: domain định nghĩa interface repository, adapter JPA cài nó, nên mũi tên phụ thuộc chỉ vào lõi; test domain không cần Spring hay DB (vài mili giây).
- Cái giá: thêm entity, mapper, adapter cho mỗi aggregate. Đáng khi có luật thật; với CRUD thuần thì ba tầng Controller → Service → Repository là đủ.
- Bẫy gặp thật: JPA **ghi trễ**. `save()` chỉ đưa vào persistence context, `INSERT` chạy lúc flush (thường là commit). Test `@Transactional` ghi bằng JPA rồi đọc bằng JDBC thấy bảng trống, phải `flush()` trước.
- **Trong STRIDE:** `ProductModel` (Java thuần) và `ProductModelJpaEntity` + `ProductModelPersistenceMapper` + `ProductModelRepositoryAdapter` (M2-03a). Lesson: G3.07 §3–4, CODE-STRUCTURE §5.4.

### Test với Spring  ·  ✅ M1
- Unit test lõi không cần Spring (nhanh, ms).
- Integration test: `@SpringBootTest` + **Testcontainers** PostgreSQL thật (không dùng H2: khác cú pháp, khác hành vi khóa).
- Context được cache giữa các test **cùng cấu hình**; cấu hình khác một chút (class có `@AutoConfigureMockMvc`, class không) là thêm một context. Nếu container là bean thì mỗi context bật thêm một container.
- Vì vậy dùng **singleton container** (G5.03 §6.2): một PostgreSQL cho cả JVM test, khai báo ngoài Spring (field `static`, nối vào bằng `DynamicPropertyRegistrar`) để `@DirtiesContext` hay việc cache loại context không tắt mất container của test khác. Đã đo: từ 2 container xuống 1.
- **Trong STRIDE:** [TestcontainersConfiguration.java](../../backend/src/test/java/com/stride/TestcontainersConfiguration.java), `CategoryControllerIT`, `CategoryTreeJdbcReadModelIT` (`@Transactional` để rollback sau mỗi test).

### Dirty checking là gì? Vì sao có thể làm chậm?  ·  ⏳ M2
**Ý trả lời**
- Entity được tải trong một persistence context (Hibernate `Session`) là **managed**. Hibernate giữ một **bản chụp** (snapshot) trạng thái lúc tải.
- Khi **flush** (thường là lúc commit), Hibernate so từng field của mọi entity managed với snapshot; field nào khác thì tự sinh `UPDATE`. Không cần gọi `save()`.
- Đây là cơ chế **tự động** của persistence context, không phải bước "kiểm tra khi gọi save".
- Cái giá: tốn bộ nhớ cho snapshot và CPU để so sánh, **kể cả khi chỉ đọc**. Tải 10.000 entity để hiển thị = 10.000 snapshot vô ích.
- Giảm: `@Transactional(readOnly = true)` (Spring báo Hibernate bỏ snapshot và không flush), đọc bằng DTO projection hoặc JDBC, giữ transaction ngắn.
- Bẫy ngược: sửa nhầm một field của entity managed → bị lưu xuống DB dù không gọi `save`.

**Trong STRIDE:** M1 đọc menu bằng `JdbcClient` nên không có dirty checking; ⏳ M2 ghi sản phẩm bằng JPA, test chứng minh đổi field rồi commit là có `UPDATE`.

### JPA dùng proxy ở đâu? `LazyInitializationException` là gì?  ·  ⏳ M2
- Quan hệ `LAZY` được thay bằng **proxy** (lớp con sinh lúc chạy); truy cập lần đầu mới chạy SQL.
- Truy cập proxy sau khi persistence context đã đóng → `LazyInitializationException`. STRIDE tắt `open-in-view` để lỗi lộ ra sớm thay vì âm thầm sinh query ở tầng view.
- `getReferenceById` trả proxy không chạy SQL (hữu ích khi chỉ cần gán khóa ngoại).
- Entity không được `final` (Hibernate cần tạo lớp con).

### JPA hay JDBC: so sánh hiệu năng  ·  ✅ M1, ⏳ M2
- JDBC/`JdbcClient`: không có persistence context, không snapshot, SQL đúng như viết → nhanh và dễ đoán cho đọc và xử lý hàng loạt.
- JPA: thêm chi phí (persistence context, dirty checking, proxy), đổi lại có cache cấp 1, `@Version`, quản lý quan hệ, ít code cho ghi aggregate.
- Hiệu năng thực tế chênh nhiều nhất do **cách dùng** (N+1, tải thừa cột, transaction dài), không do bản thân JPA.
