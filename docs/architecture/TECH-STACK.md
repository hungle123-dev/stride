# Tech Stack — STRIDE

> Mỗi lựa chọn có: **dùng ở đâu**, **vì sao**, **phương án bị loại**. Phiên bản thư viện Java do **Spring Boot BOM** quản lý (không tự ghi số phiên bản cho từng dependency); image hạ tầng được pin phiên bản cụ thể trong `deploy/compose.yaml`.
> Nguyên tắc chọn: (1) phù hợp kiến trúc hexagonal ([CODE-STRUCTURE](CODE-STRUCTURE.md)); (2) phổ biến, dễ tuyển người, dễ giải thích khi phỏng vấn; (3) chỉ thêm khi có yêu cầu đòi.

## 1. Tổng quan

| Lớp | Chọn | Từ mốc |
|---|---|---|
| Ngôn ngữ | **Java 25 LTS** | M1 |
| Framework | **Spring Boot 4.x** (Spring Framework 7, Jakarta EE 11) | M1 |
| Ranh giới module | **Spring Modulith 2.x** | M1 |
| Build | **Maven** + Maven Wrapper | M1 |
| Web API | Spring Web MVC + **virtual threads** | M1 |
| Ghi dữ liệu | **Spring Data JPA** (Hibernate 7) | M2 |
| Đọc dữ liệu / SQL nguyên tử | **`JdbcClient`** (Spring JDBC) | M2 |
| Database | **PostgreSQL 18** | M1 |
| Migration | **Flyway** | M1 |
| Cache / rate limit | **Redis 8** (hoặc Valkey 8, tương thích giao thức) | M2 |
| Message broker | **RabbitMQ 4** | M6 |
| Tìm kiếm | PostgreSQL FTS + `unaccent` + `pg_trgm` → **OpenSearch** | M2 → M8 |
| Vector (AI) | **pgvector** | M10 |
| Lưu ảnh | Port `MediaStorage`: thư mục local (dev) → S3-compatible (Cloudflare R2 / AWS S3) + CDN | M2 |
| Bảo mật | Spring Security 7, OAuth2 Resource Server (JWT), OAuth2 Client (Google OIDC) | M4 → M7 |
| Hợp đồng API | `docs/api/openapi.yaml` (OpenAPI 3.1, viết trước code) · lint **Spectral** · chặn thay đổi phá vỡ **oasdiff** | M2 ([ADR-0006](adr/0006-api-first-nextjs.md)) |
| API docs | **Swagger UI** (container `swaggerapi/swagger-ui`) hiển thị `openapi.yaml`; chỉ local/staging. springdoc dùng ở M1, bỏ ở M2-02c | M2 |
| Resilience | **Resilience4j** | M5 (VNPay) |
| Quan sát | Micrometer + **OpenTelemetry** → Grafana LGTM (Loki, Grafana, Tempo, Prometheus) | M6 |
| Edge | **Nginx** (reverse proxy, TLS, nén, cache tĩnh, rate limit, load balancer) | M1 ([ADR-0010](adr/0010-nginx-edge-reverse-proxy.md)) |
| Frontend | **Next.js** (App Router) + TypeScript + Tailwind CSS + shadcn/ui, Node 24 LTS | M1 |
| Container / CI | Docker, Docker Compose, **GitHub Actions**, GHCR | M1 |
| Hosting | 1 VM (Docker Compose + Nginx) → Kubernetes (tùy chọn) | M1 → M8 |

## 2. Các câu hỏi "có nên dùng không?"

| Công nghệ | Quyết định | Lý do |
|---|---|---|
| **Lombok** | ⚠️ **Có, nhưng chỉ ở `adapter` và `config`**. **Cấm** ở `domain`, `application`, `api`, `sharedkernel` (Checkstyle ép, xem [CODE-STRUCTURE §9](CODE-STRUCTURE.md)) | Ở lõi, `record` của Java 25 đã thay được `@Value`/`@Data`, và constructor viết tay làm rõ luật khởi tạo của aggregate. Ở adapter, `@Getter/@Setter` cho JPA entity, `@RequiredArgsConstructor` cho Spring bean và `@Slf4j` giúp bớt code thừa mà không đụng vào nghiệp vụ. Không dùng `@Data`/`@EqualsAndHashCode` trên JPA entity (lỗi equals/hashCode với proxy Hibernate và lazy loading) |
| **Spring Data JPA** | ✅ **Có, cho phía ghi** (lưu và tải aggregate) | Có sẵn `@Version` (optimistic lock), auditing, cascade cho aggregate nhiều bảng (`Order` + `OrderLine`), hệ sinh thái lớn. JPA entity là **mô hình lưu trữ riêng**, có mapper sang domain, nên domain không bị JPA chi phối |
| JPA cho đọc danh sách | ❌ | PLP cần facet, `GROUP BY`, phân trang trên read model: SQL tay qua `JdbcClient` nhanh và rõ hơn, không có N+1 |
| JPA cho giữ tồn kho | ❌ | Dùng câu `UPDATE … WHERE available >= q` nguyên tử qua `JdbcClient` ([ADR-0004](adr/0004-inventory-atomic-conditional-update.md)) |
| Spring Data JDBC | ⚪ Phương án dự phòng | Hợp DDD (tải và lưu trọn aggregate, không lazy loading), nhưng thiếu một số tiện ích và ít tài liệu hơn. Vì đã có mapper riêng, đổi sang JDBC chỉ ảnh hưởng `adapter.out.persistence` |
| jOOQ / QueryDSL | ❌ | `JdbcClient` + text block SQL đủ cho số truy vấn hiện có; tránh thêm bước sinh code |
| **MapStruct** | ❌ (lúc đầu) | Domain dựng lại bằng `reconstitute(...)` và không có setter, nên MapStruct khó dùng; mapper viết tay ngắn và dễ đọc. Xem lại nếu số mapper > 30 |
| **Spring Modulith** | ✅ | Kiểm ranh giới module (`verify()`), event publication registry (outbox), module test, tự sinh sơ đồ module. Đây là công cụ chuẩn cho modular monolith trên Spring |
| Spring WebFlux / Reactive | ❌ | Virtual threads (Java 21+) cho throughput tương đương với code chặn (blocking) dễ đọc, dễ debug |
| Spring Cloud / microservices | ❌ (đến M8) | Monolith ([ADR-0001](adr/0001-modular-monolith.md)) |
| Kafka | ❌ | Thông lượng event thấp; RabbitMQ đủ dùng và vận hành nhẹ hơn ([ADR-0003](adr/0003-module-communication.md)) |
| GraphQL | ❌ | REST + OpenAPI đủ; GraphQL làm khó HTTP cache và rate limit |
| Liquibase | ❌ | Flyway dùng SQL thuần, đơn giản hơn |
| Hibernate Envers | ❌ | Audit log được ghi có chủ đích ở application (ADM-10), không chụp toàn bộ bảng |
| Keycloak | ⚪ Cân nhắc ở M7 | MVP: Spring Security tự cấp JWT + Google OIDC là đủ. Nếu cần SSO cho nhân viên hoặc MFA thì dùng Keycloak |
| Elasticsearch | ❌ → OpenSearch | Giấy phép mở (Apache 2.0), API tương thích ([ADR-0009](adr/0009-search-postgres-first.md)) |
| H2 cho test | ❌ | Luôn dùng Testcontainers PostgreSQL |
| Thymeleaf | ❌ | Frontend tách riêng bằng Next.js ([ADR-0006](adr/0006-api-first-nextjs.md)) |

## 3. Backend: dependency theo nhóm

| Nhóm | Starter / thư viện | Tầng được dùng |
|---|---|---|
| Web | `spring-boot-starter-webmvc`, `spring-boot-starter-validation` | `adapter.in.web`, `platform.web` |
| JSON | Jackson 3 (mặc định trong Boot 4) | adapter |
| Persistence | `spring-boot-starter-data-jpa`, `spring-boot-starter-jdbc`, `postgresql`, `spring-boot-starter-flyway` + `flyway-database-postgresql` | `adapter.out.persistence`, `platform.persistence` |
| Modulith | `spring-modulith-starter-core`, `spring-modulith-starter-jpa` (event registry), `spring-modulith-starter-test` | `config`, test |
| Transaction ở lõi | `jakarta.transaction-api` (chỉ annotation) | `application` |
| Cache | `spring-boot-starter-data-redis`, `spring-boot-starter-cache` | adapter |
| Bảo mật | `spring-boot-starter-security`, `spring-boot-starter-oauth2-resource-server`, `…-oauth2-client` (M7) | `platform.security` |
| HTTP ra ngoài | `RestClient` (có sẵn); retry bằng `@Retryable` có sẵn trong Spring Framework 7; circuit breaker bằng Resilience4j* | `adapter.out.*` |
| Quan sát | `spring-boot-starter-actuator`, `micrometer-registry-prometheus`, OpenTelemetry starter | `platform.observability` |
| Tiện ích | `lombok` (provided, chỉ adapter/config), `java-uuid-generator` (UUIDv7) | — |
| Test | `spring-boot-starter-test` (JUnit Jupiter, AssertJ, Mockito), `testcontainers` (postgresql, rabbitmq), `archunit-junit5`, `wiremock`, `rest-assured` | test |
| Chất lượng | Spotless (palantir-java-format), Checkstyle (chỉ luật cấm import), JaCoCo, PIT, Error Prone | build |

\* Kiểm tra artifact Resilience4j tương thích Spring Boot 4 khi tới M5; nếu chưa có thì dùng `resilience4j-circuitbreaker` (core) + cấu hình tay.

**Lưu ý Boot 4:** Spring Boot 4 tách auto-configuration thành nhiều module nhỏ, nên vài starter đổi tên (ví dụ `-webmvc`, `-flyway`). Khi dựng M1, đối chiếu tên starter với trang Spring Initializr của bản Boot đang dùng.

## 4. Frontend

| Hạng mục | Chọn | Lý do |
|---|---|---|
| Framework | Next.js App Router (Server Components, SSR/ISR) | SEO cho PLP/PDP (NFR-07), LCP tốt |
| Ngôn ngữ | TypeScript strict | — |
| UI | Tailwind CSS + shadcn/ui (Radix) | Dựng nhanh giao diện kiểu "flat, đen trắng, chữ in hoa" giống phong cách tham khảo; component có sẵn accessibility |
| Gọi API | Client sinh từ OpenAPI (`openapi-typescript` 7 + `openapi-fetch`, ghim phiên bản; từ M2-02a). Không dùng Axios: `fetch` có sẵn và cache của Next.js xoay quanh `fetch` | Kiểu dữ liệu FE luôn khớp hợp đồng BE |
| State phía client | URL search params (bộ lọc), TanStack Query (giỏ hàng, wishlist) | Bộ lọc nằm trên URL (PLP-10) |
| Form | React Hook Form + Zod | Kiểm dữ liệu checkout |
| Ảnh | `next/image` qua CDN | NFR-08 |
| Test | Vitest (unit), Playwright (E2E) | — |

## 5. Hạ tầng theo môi trường

| Thành phần | Local (`compose.yaml`) | Staging/Prod MVP (1 VM) | Scale (M8) |
|---|---|---|---|
| Edge | — (gọi thẳng cổng) hoặc Nginx container để thử | **Nginx** + Let's Encrypt | Cloud LB/CDN → Nginx hoặc Kubernetes Gateway API |
| App | `./mvnw spring-boot:run`, `next dev` | Container `api`, `web` | ≥ 2 replica mỗi loại |
| PostgreSQL | Container | Managed (Neon / Supabase / RDS) hoặc container + backup | Primary + read replica |
| Redis | Container | Container hoặc managed | Managed |
| RabbitMQ | (từ M6) container | Container | Managed / cluster |
| Quan sát | `grafana/otel-lgtm` (một container) | Grafana Cloud free hoặc stack LGTM | — |

## 6. Phiên bản & nâng cấp
- Java 25 LTS và Spring Boot 4.x là đường chính; Dependabot mở PR nâng cấp hằng tuần; patch được tự merge khi CI xanh, minor/major phải review.
- Lombok phải dùng bản hỗ trợ JDK 25. Đây là rủi ro đã biết khi nâng JDK, và cũng là một lý do để giới hạn Lombok ở adapter.
