# Testing Strategy

> Căn cứ: bài [G5.01](../../../LearningSE/Lessons/gd5-kiem-thu/01-unit-test.md)–[G5.06](../../../LearningSE/Lessons/gd5-kiem-thu/06-test-plan.md). Mục tiêu đo được: NFR-11 (domain coverage ≥ 90%, mutation ≥ 75%).

## 1. Kim tự tháp theo tầng hexagonal

| Tầng | Loại test | Công cụ | Dùng gì thay phụ thuộc | Tốc độ | Số lượng |
|---|---|---|---|---|---|
| `domain` | Unit | JUnit 5, AssertJ | Không cần | ms | **Nhiều nhất** |
| `application.service` | Unit | JUnit 5 | **Fake** cài port (in-memory), không mock khi có thể | ms | Nhiều |
| `adapter.out.persistence` | Integration | Testcontainers PostgreSQL + Flyway thật | DB thật | giây | 1+ mỗi adapter |
| `adapter.out.<hệ ngoài>` | Integration | WireMock | Server giả HTTP | giây | Mỗi luồng + lỗi/timeout |
| `adapter.in.web` | Slice / integration | `@WebMvcTest` + MockMvc; hợp đồng lỗi | Mock use case | giây | Mỗi endpoint |
| Module | Module test | Spring Modulith `@ApplicationModuleTest`, `Scenario` | Module khác bị cô lập | giây | Mỗi luồng sự kiện |
| Kiến trúc | ArchUnit + `ApplicationModules.verify()` | | | giây | 1 bộ |
| Frontend | Unit/component | Vitest + Testing Library | Mock API (MSW) | ms | Logic hiển thị, form checkout |
| Hệ thống (API) | E2E API (REST Assured) trên docker compose | | | phút | Luồng P0 (US-01..07) |
| Hệ thống (UI) | E2E trình duyệt | Playwright trên staging | | phút | Luồng mua hàng chính (từ M5) |
| Hiệu năng | k6 | | | phút | Kịch bản NFR-01/02/03 (M4, M8) |

Vì sao **fake** thay vì mock cho port: fake (ví dụ `InMemoryOrderRepository`) dùng lại được ở nhiều test, kiểm hành vi chứ không kiểm cách gọi, và không vỡ khi refactor bên trong. Mock (Mockito) chỉ dùng để kiểm "có gọi port ra không" (ví dụ đã gửi `release` cho inventory).

## 2. Quy ước
- Đặt tên: câu camelCase mô tả hành vi, không gạch dưới (Checkstyle `MethodName`, G5.01 §6.2), ví dụ `cancelByCustomerIsRejectedWhenAlreadyShipped`; `@DisplayName("[ORD-14] customer cannot cancel a shipped order")`.
- Cấu trúc **Arrange–Act–Assert**; mỗi test một hành vi.
- Thời gian: `Clock.fixed(...)`. ID: sinh cố định trong test.
- Dữ liệu test: **Test Data Builder** (`anOrder().withStatus(SHIPPED).build()`), không dùng fixture JSON lớn.
- Không dùng H2 thay PostgreSQL.
- Integration test dùng **một** PostgreSQL cho cả lần chạy (singleton container trong `TestcontainersConfiguration`, G5.03 §6.2), nên test không được giả định bảng trống: rollback bằng `@Transactional` hoặc tự tạo dữ liệu riêng (G5.03 §6.1). Không bật `testcontainers.reuse` trên CI.
- Test ghi bằng JPA rồi đọc bằng JDBC trong **cùng** transaction (test có `@Transactional`) phải `entityManager.flush()` trước khi đọc: Hibernate chỉ gửi `INSERT` khi flush, mà test rollback nên không bao giờ commit. Ứng dụng thật không cần, vì use case commit trước khi có request đọc (`ProductModelPersistenceIT`).
- Test tồn kho đồng thời: `ExecutorService` + `CountDownLatch` với 100 luồng trên Testcontainers (US-05).

## 3. Contract test

### 3.1 Code khớp `openapi.yaml`
Mọi response MockMvc trong mọi test tự được kiểm theo spec (status, content type, body, header), không test nào quên được (G5.04 §7, ADR-0006). Chi tiết luật: [API-GUIDELINES §10](../api/API-GUIDELINES.md). Hệ quả khi viết test:
- Test vẫn assert **giá trị** (`jsonPath`, header); contract test chỉ lo hình dạng.
- Test gửi request tới path chưa có spec thì response phải là Problem Details. Endpoint mới: viết spec trước, rồi mới viết test.
- Bản thân bộ kiểm có unit test riêng với các ca âm (`OpenApiContractTest`): đổi tên field ở node lồng nhau, sai `uuid`, sai content type… đều phải đỏ.

### 3.2 Giữa domain và SQL
Với luật được thực thi ở hai nơi (ADR-0004), viết một lớp trừu tượng `StockReservationContract` chứa các ca test; `StockItemTest` (domain) và `StockItemRepositoryAdapterIT` (SQL) cùng kế thừa → cùng một bộ ca test chạy trên hai cách cài đặt.

## 4. Truy vết yêu cầu → test
- Mỗi AC trong SRS §3 có ít nhất một test chứa ID của nó.
- Script `scripts/trace.sh` (M1) liệt kê các ID `US-*`, `BR-*`, `NFR-*` chưa xuất hiện trong `src/test` → in ra trong CI summary.

## 5. Cổng chất lượng trong CI

| Cổng | Ngưỡng | Từ mốc |
|---|---|---|
| Unit + ArchUnit + `ApplicationModules.verify()` | 100% pass | M1 |
| Integration (Testcontainers) | 100% pass | M1 |
| JaCoCo line coverage `domain` | ≥ 90% | M1 |
| PIT mutation score `domain` | ≥ 75% | M4 |
| OpenAPI breaking-change check | 0 thay đổi phá tương thích chưa được duyệt | M2 |
| k6 smoke (p95 < 300 ms, lỗi < 1%) | pass | M2 |
| E2E Playwright (US-01..07) trên staging | pass | M5 |
| Dependency/SAST scan | 0 lỗi High/Critical | M7 |

## 6. Definition of Done cho test
AC có test · luật biên có test (ví dụ 1.600.000₫ và 1.599.999₫) · đường lỗi có test · test chạy được độc lập và theo thứ tự bất kỳ.
