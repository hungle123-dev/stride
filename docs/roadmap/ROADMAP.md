# Roadmap — Xây website theo từng lát cắt, mỗi lát áp dụng kiến thức nào

> **Lessons** ([D:\LearningSE\Lessons](../../../LearningSE/Lessons/README.md)) là kiến thức **đã học**. Roadmap này **không phải lộ trình học**: nó là kế hoạch **xây website**. Ở mỗi mốc, cột "Áp dụng" chỉ ra bài nào được đem vào dùng và dùng ở chỗ nào trong code. Cột "Góc phỏng vấn" chỉ ra câu hỏi phỏng vấn nào trả lời được bằng code của mốc đó; G0 (Java core, OOP, concurrency, CSDL) không có mốc riêng mà nằm rải trong code, tra ở [bản đồ phỏng vấn](../interview/README.md).
> Bỏ qua G0 (nền tảng CS): đó là kiến thức dùng ngầm, không tạo việc riêng.
> **Cách làm:** mỗi mốc là một **lát cắt dọc** (vertical slice): backend + frontend + hạ tầng + test cho một nhóm tính năng, **chạy được trọn vẹn ở máy** (Docker Compose, qua Nginx) và CI xanh khi kết thúc. Deploy tự động (CD) bắt đầu từ M5, khi học tới phần đó (YAGNI: chưa cần môi trường thật thì chưa dựng). Không có mốc "chỉ làm backend" hay "chỉ viết test".
> **Nguyên tắc:** mỗi kỹ thuật chỉ đưa vào khi có yêu cầu SRS đòi hỏi; mỗi mốc để lại **bằng chứng** kiểm chứng được.

## 0. Tổng quan

```
 M0 Thiết kế ✅ ─► M1 Khung chạy được ✅ ─► M2 Duyệt sản phẩm ─► M3 Giỏ & khuyến mãi ─► M4 Đặt hàng ─► M5 Thanh toán & sau mua ══► MVP v1.0 (production)
                                                                                                                  │
   ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
   ▼
 M6 Bất đồng bộ & quan sát ─► M7 Bảo mật ─► M8 Scale & release ─► M9 Độ tin cậy & portfolio ══► v2.0
                                                                       └─► M10 AI features ─► M11 RAG ─► M12 AI Agent
```

| Mốc | Website có thêm gì | Áp dụng (Lessons) | Góc phỏng vấn ([bản đồ](../interview/README.md)) | Bằng chứng | Trạng thái |
|---|---|---|---|---|---|
| **M0** | PRD, SRS, kiến trúc, ADR | G2, G3, G10.01 | Viết tài liệu, ADR, trade-off | Bộ `docs/` | ✅ |
| **M1** | Header + menu danh mục chạy qua Nginx (local) | G1, G3.07–08, G4.03, G4.08, G5.01, G5.05, G6.01–03 | Record, immutability, `HashMap`, `ThreadLocal`, DI, hexagonal, CQRS, xử lý exception, viết SQL tay | CI xanh, ArchUnit, cả hệ thống chạy bằng một lệnh compose | ✅ `v0.1.0` |
| **M2** | Trang chủ, danh mục + bộ lọc, chi tiết sản phẩm, tìm kiếm, admin sản phẩm | G3.09, G4.01–02, G4.04–05, G4.09–10, G5.03 | Index, `EXPLAIN ANALYZE`, **N+1**, dirty checking, proxy JPA, cache-aside, phân trang keyset | p95 PLP, query plan, OpenAPI | ⏭️ |
| **M3** | Giỏ hàng, wishlist, voucher | G3.01, G3.05, G5.02, G1.09 | SOLID, Strategy, `sealed`, TDD | Bảng test US-02 xanh | |
| **M4** | Tài khoản, checkout COD, tồn kho, đơn hàng | G3.05 (State), G4.06–07, G4.12, G8.02, G8.04, G5.04 | **Transaction, isolation, lost update, optimistic / pessimistic / conditional update, deadlock**, idempotency key | 100 request tranh 1 SKU → 0 bán vượt | |
| **M5** | VNPay, tra đơn, hủy, trả hàng, trợ giúp, pháp lý → **go-live** | G4.02, G8.05, G9.04, G5.06, G6.02 (CD), G6.04, G6.06, G2.04 | **Webhook idempotent**, job trên nhiều instance (`SKIP LOCKED`), retry, circuit breaker | Production URL, test plan, ma trận truy vết | 🚀 v1.0 |
| **M6** | Email, GHN thật, hội viên (điểm/hạng) | G4.11, G9.05, G7.01–04 | Outbox, at-least-once, consumer idempotent, RabbitMQ, observability | Dashboard Grafana, SLO, trace end-to-end | |
| **M7** | Google login, RBAC admin, rate limit | G8.01–06 | OWASP, OAuth2/OIDC, RBAC, rate limit | Threat model, ZAP sạch | |
| **M8** | Release sneaker, tìm kiếm nâng cao, nhiều instance | G9.01–06, G6.05 | Scale ngang, hot key, hàng đợi ảo | k6 1.000 rps; 2.000 người / 200 đôi → 0 bán vượt | |
| **M9** | Game day, postmortem, case study | G7.05, G10.02–05 | Sự cố, postmortem, kể chuyện | Postmortem, bài viết | 🚀 v2.0 |
| **M10–12** | Tìm kiếm ngữ nghĩa, tóm tắt review, trợ lý RAG, AI agent | AI Engineering | — | Eval set, PR thêm agent không sửa domain | |

---

## M0 — Khám phá & thiết kế ✅
| Áp dụng | Ở đâu |
|---|---|
| G2.03 user story, AC Given–When–Then, NFR có số | [SRS §3, §5](../product/SRS.md) |
| G2.04 PRD/SRS, EARS, truy vết | [PRD](../product/PRD.md), [SRS §4](../product/SRS.md), [BA review](../product/BA-REVIEW.md) |
| G3.06 C4, ERD · G3.07 Hexagonal/Clean · G3.08 modular monolith | [ARCHITECTURE](../architecture/ARCHITECTURE.md), [CODE-STRUCTURE](../architecture/CODE-STRUCTURE.md) |
| G3.09 DDD: bounded context, aggregate, context map, ngôn ngữ chung | [DOMAIN-MODEL](../architecture/DOMAIN-MODEL.md), [GLOSSARY](../product/GLOSSARY.md) |
| G3.10 ADR · G10.03 trade-off | [10 ADR](../architecture/adr/README.md) |
| G10.01 viết tài liệu | Toàn bộ `docs/` |

---

## M1 — Khung chạy được (walking skeleton) ✅
**Mục tiêu:** một lát mỏng nhất đi qua **mọi tầng và mọi hạ tầng**: trình duyệt → Nginx → Next.js → Spring Boot → PostgreSQL, chạy bằng Docker Compose và kiểm bằng CI. Tính năng duy nhất: **menu danh mục** (NAV-03, NAV-04).

| Phần | Việc |
|---|---|
| Repo | `backend/`, `frontend/`, `deploy/`, `docs/`; Maven Wrapper; Conventional Commits; branch protection |
| Backend | `platform` (Problem Details, `ApiResponse`, request id), module `catalog` tối thiểu: read model SQL + `GET /api/v1/categories/tree`; Flyway; springdoc. Chưa có aggregate, `Money`, `Clock`: M1 chỉ đọc, những thứ đó đến cùng use case đầu tiên cần chúng (YAGNI, G3.01) |
| Frontend | Next.js + Tailwind + shadcn/ui; layout chung: announcement bar, header, mega menu, footer (NAV-01..09) với dữ liệu thật từ API |
| Hạ tầng | Dockerfile multi-stage cho `api` và `web`; `compose.yaml` (postgres, profile `full` có api, web, Nginx; `healthcheck` + `depends_on: service_healthy`); Nginx định tuyến `/` và `/api/` ([ADR-0010](../architecture/adr/0010-nginx-edge-reverse-proxy.md)). TLS khi deploy (M5) |
| CI | Một `ci.yml` (G1.05, G6.02 §4): job `backend` và `frontend` chạy song song trên mọi PR (hai check bắt buộc); push vào `main` thêm job build image (cache layer bằng GHA cache) để kiểm Dockerfile. **Chưa** đẩy image, chưa deploy (CD ở M5) |
| Test | ArchUnit + `ApplicationModules.verify()`; Testcontainers cho read model, API và Problem Details. Test domain đến cùng aggregate đầu tiên (M2) |

| Áp dụng | Ở đâu |
|---|---|
| G1.01–03 Git, trunk-based, Conventional Commits, SemVer | [CONTRIBUTING](../../CONTRIBUTING.md) |
| G1.04 Maven · G1.05 CI | `pom.xml`, `.github/workflows/ci.yml` |
| G1.08 Clean code · G5.05 phân tích tĩnh | Spotless, Checkstyle (bộ luật của G5.05 §6.2, áp cả code test), JaCoCo |
| G2.05 Ước lượng | [BACKLOG](BACKLOG.md): M1–M5 chia thành story lát cắt dọc, có story point và story tham chiếu |
| G3.07–08 Hexagonal, modular monolith | Cấu trúc package, Spring Modulith |
| G4.03 Spring Boot · G4.08 Migration | `config/`, profile, Flyway `db/migration/catalog` |
| G5.01 Unit test · G5.03 Integration test | Tên test là câu camelCase; Testcontainers PostgreSQL thật |
| G6.01 Docker · G6.02 CI · G6.03 12-factor | Dockerfile multi-stage có layer dependency riêng, workflow CI, cấu hình bằng biến môi trường |

**DoD:** PR chạy CI xanh; `docker compose -f deploy/compose.yaml --profile full up -d --build` → `http://localhost:8000` hiện menu thật. **Tag** `v0.1.0`.

**Kết quả (09/12/2026):** đạt DoD. CI xanh trên `main`; compose `full` lên đủ 4 service healthy; qua Nginx: `/` hiện menu từ API thật, `/api/v1/categories/tree` trả cây, lỗi trả Problem Details có `code` + `traceId`, `/actuator/` bị chặn. 27 SP, chưa đo velocity ([BACKLOG §3](BACKLOG.md#3-m1-khung-chạy-được--27-sp)).

---

## M2 — Duyệt sản phẩm (catalog & browse)
**Website có:** trang chủ (hero, carousel, What's Hot, lối tắt danh mục), trang danh mục có bộ lọc/sắp xếp/phân trang/facet, trang chi tiết sản phẩm (gallery, màu, size, mô tả, gợi ý), tìm kiếm + gợi ý, outlet, review (đọc), admin tạo và đăng sản phẩm. Seed ~120 mẫu sản phẩm.
**Yêu cầu:** HOME-01..03, 06, 07 · PLP-01..10, 13 · PDP-01..07, 09, 10, 12, 15, 18 · SRCH-01..04 · REV-01, 04..06 · PRM-01, 05 · ADM-01, 02, 04, 13 · ADM-15 (tạm thời: Nginx basic auth) · UTL-01.

**Chia nhỏ:** 6 phần M2.1 → M2.6 (hợp đồng API → admin + lõi domain → PLP → PDP + review → tìm kiếm + trang chủ → hiệu năng), mỗi phần có mục tiêu và demo riêng: xem [BACKLOG §4](BACKLOG.md#4-m2-duyệt-sản-phẩm-đang-làm-78-sp).

**Lần đầu có lõi domain:** use case ghi đầu tiên (admin tạo/đăng sản phẩm, sửa cây danh mục) mang theo aggregate (`Product`, `Category`), value object `Money`, `DomainException` + `ErrorCode` → Problem Details 404/409/422, `Clock` inject vào use case. Thêm đúng lúc cần, không viết trước (G3.01 YAGNI).

| Áp dụng | Ở đâu |
|---|---|
| G3.09 Aggregate | `ProductModel` → `Article` → `SellableUnit`; `publish()` giữ luật |
| G4.01 REST · G4.02 OpenAPI | Bắt đầu API-first ([ADR-0006](../architecture/adr/0006-api-first-nextjs.md)): `docs/api/openapi.yaml` viết trước (kể cả spec bù cho `/categories/tree`), lint + chặn thay đổi phá vỡ trong CI; `GET /products` (lọc trên URL), `GET /articles/{code}`; kiểu TS sinh từ spec |
| G5.04 Contract test | Test gọi API thật và kiểm khớp `openapi.yaml`, chạy trong CI |
| G4.04 SQL · G4.05 Index | Read model `article_tile`, facet `GROUP BY`, index GIN cho FTS/trigram; `EXPLAIN ANALYZE` cho PLP |
| G4.09 NoSQL | Ghi lý do chưa dùng Mongo/OpenSearch ([ADR-0009](../architecture/adr/0009-search-postgres-first.md)) |
| G4.10 Redis | Cache-aside PDP và cây danh mục; xóa cache khi `ProductPublished`/`ArticlePriceChanged` |
| G5.03 Testcontainers | Test read model và search trên Postgres thật |

**Góc phỏng vấn** ([04](../interview/04-database.md), [05](../interview/05-spring.md)):
- Làm đúng quy trình tối ưu: đo → khoanh vùng → `EXPLAIN (ANALYZE, BUFFERS)` → sửa → đo lại; lưu query plan trước/sau.
- Cố ý viết bản **N+1** của trang danh sách, test đếm số câu SQL, rồi sửa (câu chuyện S6).
- Ít nhất một ví dụ index **không** được dùng (hàm bọc cột, `LIKE '%x'`, độ chọn lọc thấp) và cách sửa.
- Test dirty checking: đổi field entity rồi commit là có `UPDATE` không cần `save`; `readOnly = true` thì không.

**Bằng chứng:** p95 `GET /products` < 200 ms (k6 smoke ở 50 rps); query plan trước và sau khi thêm index. **Tag** `v0.2.0`.

---

## M3 — Giỏ hàng, wishlist, khuyến mãi
**Website có:** thêm vào giỏ (popup xác nhận), trang giỏ (sửa size/số lượng, xóa), voucher, gợi ý "mua thêm X₫ để được free ship", wishlist (♥) cho cả khách chưa đăng nhập.
**Yêu cầu:** CART-01..06, 08 (phần lưu giỏ khách vãng lai), 09, 10 · WISH-01..03 · PRM-02, 03, 06 · BR-02, 10, 14 · US-01, US-02.

| Áp dụng | Ở đâu |
|---|---|
| G3.01 SOLID (OCP) · G3.05 Strategy | `sealed interface DiscountRule` (`PercentOff`, `AmountOff`): thêm loại giảm giá mới không sửa code cũ |
| G5.02 TDD | Bảng ví dụ US-02 (E1–E6) viết thành test trước khi code `Voucher.evaluate` |
| G1.09 Refactoring | Tách `DiscountAllocation` khỏi `Voucher` khi xuất hiện luật phân bổ (BR-14) |
| G3.02 DI · ACL | `shopping` gọi giá qua `PricingPort` → `catalog.api` |
| G4.10 Redis (tùy chọn) | Giỏ hàng của khách vãng lai: lưu Postgres trước, đo rồi mới quyết định có chuyển sang Redis |

**Tag** `v0.3.0`.

---

## M4 — Tài khoản, checkout COD, tồn kho, đơn hàng (lõi của hệ thống)
**Website có:** đăng ký/đăng nhập email, hồ sơ, sổ địa chỉ (Tỉnh → Phường), checkout 3 bước, đặt COD, trang xác nhận, "Đơn hàng của tôi", khách tự hủy đơn; admin xem và điều chỉnh tồn kho.
**Yêu cầu:** ACC-01..03, 06 · CART-08, WISH-02 (gộp giỏ/wishlist khi đăng nhập) · CHK-01..09 · ORD-02, 03, 06, 14 · ADM-03, ADM-15 (vai trò `ADMIN`) · BR-04, 13, 15, 18..20 · US-03, US-05.

| Áp dụng | Ở đâu |
|---|---|
| G3.05 State | `OrderStatus.transitionTo` (máy trạng thái BR-18) |
| G4.06 Transaction | `PlaceOrderService`: một transaction cục bộ ([ADR-0005](../architecture/adr/0005-checkout-local-transaction.md)) |
| G4.07 Locking | Giữ tồn kho bằng UPDATE có điều kiện ([ADR-0004](../architecture/adr/0004-inventory-atomic-conditional-update.md)); `@Version` cho admin |
| G4.12 Idempotency | `Idempotency-Key` cho `POST /orders` (US-03 AC4) |
| G8.02 Authentication · G8.04 Hash | JWT access 15 phút + refresh token xoay vòng; Argon2id; khóa sau 5 lần sai |
| G5.04 Load test | k6: 100 VU tranh 1 SKU; **benchmark optimistic / pessimistic / conditional update** |

**Góc phỏng vấn** ([03](../interview/03-concurrency.md), [04](../interview/04-database.md), [05](../interview/05-spring.md)):
- Test minh họa **lost update** ở Read committed (đọc → kiểm → ghi, không khóa) rồi sửa.
- Cài **cả 3 cách** giữ tồn kho (optimistic `@Version` + retry, pessimistic `SELECT … FOR UPDATE`, conditional update) sau cùng một port; chạy cùng bài test đồng thời và k6; giữ conditional update cho production theo [ADR-0004](../architecture/adr/0004-inventory-atomic-conditional-update.md) (câu chuyện S4).
- Test **deadlock**: hai đơn giữ 2 SKU theo thứ tự ngược nhau → PostgreSQL báo `deadlock detected`; sắp xếp SKU thì hết.
- Test các bẫy `@Transactional`: gọi nội bộ, checked exception, lỗi ở bước cuối thì tồn kho được trả lại.
- `Idempotency-Key`: bấm 2 lần và 2 request đồng thời cùng key → đúng 1 đơn (câu chuyện S5).

**Bằng chứng:** báo cáo benchmark khóa (p50/p95/p99, số lần retry, số deadlock, số đơn bán vượt). **Tag** `v0.4.0`.

---

## M5 — Thanh toán, sau mua, go-live 🚀 MVP v1.0
**Website có:** VNPay (sandbox → thật), trang tra đơn không cần đăng nhập, yêu cầu trả hàng + QA + hoàn tiền (admin), quản lý đơn và voucher (admin), trung tâm trợ giúp + bảng size, trang chính sách, footer pháp lý, sitemap/SEO, cookie consent. **Deploy production.**
**Yêu cầu:** PAY-01..04 · ORD-01, 07..10, 13 (email qua module `notification` nghe integration event, chạy trong tiến trình) · ADM-05, 06 · HLP-01..05, 07 · LEG-01..03 · SEO-02 · NAV-11 · US-04, US-06.

| Áp dụng | Ở đâu |
|---|---|
| G4.02 Webhook · G8.05 Bảo mật API | IPN VNPay: kiểm checksum trước khi parse, idempotent theo mã giao dịch |
| G9.04 Resilience | Timeout, retry có backoff, circuit breaker (Resilience4j) khi gọi VNPay |
| G3.04 Adapter | `PaymentGateway`: `CodGateway`, `VnpayGateway`: thêm MoMo = thêm adapter |
| G5.06 Test plan, DoD | Test plan cho go-live; checklist release |
| G2.04 Ma trận truy vết | Script liệt kê ID SRS chưa có test, chạy trong CI |
| G6.02 CD · G6.04 Cloud | Lần đầu có CD: đẩy image lên GHCR, VM staging + production, deploy tự động khi merge, smoke test, rollback bằng image cũ |
| G6.06 Deploy strategy | Blue-green sau Nginx + migration expand/contract; feature flag cho VNPay; diễn tập rollback |
| G7.03 Health check | `/actuator/health/readiness` để Nginx/compose kiểm tra |

**Góc phỏng vấn** ([07](../interview/07-jobs-webhooks.md)):
- Viết test cho từng tình huống lỗi của IPN **trước** khi viết code: gọi lại nhiều lần, sai chữ ký, sai số tiền, IPN đến sau khi đơn đã hết hạn, IPN không bao giờ tới (job hỏi trạng thái VNPay).
- Job hết hạn đơn chạy đúng khi có 2 instance (blue-green): nhận việc bằng `FOR UPDATE SKIP LOCKED` + chuyển trạng thái có điều kiện (câu chuyện S8).
- Kiểm chứng `fixedRate`/`fixedDelay` với scheduler virtual thread bằng test, không đoán.

**DoD:** toàn bộ P0 trong SRS có test; E2E US-01..07 xanh trên staging; production có backup; rollback < 5 phút đã được diễn tập. **Tag** `v1.0.0`.

---

## M6 — Bất đồng bộ & quan sát
**Website có:** email/SMS đi qua RabbitMQ (worker riêng, có retry và DLQ), GHN thật (vận đơn, theo dõi), hội viên: điểm, hạng, ví voucher, panel hội viên.
**Yêu cầu:** ORD-04, 12 · LOY-01..08 · PDP-11 · BR-08, 09, 12.

| Áp dụng | Ở đâu |
|---|---|
| G4.11 Message queue | Integration event ra RabbitMQ; DLQ; retry có backoff |
| G9.05 Outbox | Spring Modulith event publication registry; consumer idempotent |
| G7.01 Logging | Log JSON, `traceId`, không có PII; log truy cập Nginx dạng JSON |
| G7.02 Metrics & tracing | OpenTelemetry: một trace xuyên suốt Nginx → API → DB → RabbitMQ → email |
| G7.03 Alerting · G7.04 SLO | SLO checkout 99.5%, cảnh báo theo burn rate |

---

## M7 — Bảo mật
**Website có:** đăng nhập Google, phân quyền admin (Merchandiser/OrderOps/CS/Admin), audit log, rate limit, quản lý đồng ý (consent), xóa tài khoản.
**Yêu cầu:** ACC-04, 05, 07 (Google) · ADM-10 (RBAC + audit log) · LEG-04 · NFR-06, 07.

| Áp dụng | Ở đâu |
|---|---|
| G8.01 OWASP | Tự kiểm theo từng mục Top 10; ZAP baseline trong CI |
| G8.02 OIDC · G8.03 RBAC | Google login; `@PreAuthorize` ở web adapter; kiểm quyền sở hữu đơn (chống IDOR) |
| G8.04 Mã hóa, secret | Mã hóa cột PII; secret lấy từ biến môi trường / secret manager |
| G8.05 Supply chain | Dependabot, OWASP Dependency-Check, SAST |
| G8.06 Threat modeling | STRIDE cho checkout, IPN, admin |

---

## M8 — Scale & release sneaker
**Website có:** trang Release Dates + lời nhắc, mở bán đúng giờ với hàng đợi ảo, tìm kiếm chịu lỗi chính tả và từ đồng nghĩa, nhiều instance phía sau Nginx.
**Yêu cầu:** REL-01..03 · SRCH-05..07 · NFR-01, 02.

| Áp dụng | Ở đâu |
|---|---|
| G9.01 Scale | Nginx `upstream` cho nhiều instance `api`/`web`; app stateless; CDN |
| G9.02 Replication | Read replica cho PLP/search |
| G9.03 Nhất quán | Read model chấp nhận trễ; tồn kho nhất quán mạnh |
| G9.04 Rate limit | Token bucket (Redis) cho release; hàng đợi ảo |
| G9.05 Saga, CQRS | Tách `payment` thành service riêng + saga; OpenSearch projection |
| G9.06 Ước lượng | Tính dung lượng cho kịch bản 2.000 người / 200 đôi |
| G6.05 Kubernetes/Terraform (tùy chọn) | Gateway API, HPA, hạ tầng bằng code |

---

## M9 — Độ tin cậy & portfolio 🚀 v2.0
| Áp dụng | Ở đâu |
|---|---|
| G7.05 Sự cố | Game day: tắt Redis, làm chậm VNPay, RabbitMQ chết → postmortem không đổ lỗi, runbook |
| G10.02 Giao tiếp | Trình bày trade-off của ADR-0001/0004/0005 |
| G10.03 Nợ kỹ thuật | Rà sổ TD-1..3, trả nợ hoặc gia hạn có lý do |
| G10.04 AI coding tools | Ghi lại cách dùng AI có kiểm soát trong dự án |
| G10.05 Chia sẻ | Blog, case study, ví dụ mẫu đóng góp cho cộng đồng |

---

## M10–M12 — AI Engineering

**Vì sao kiến trúc đã sẵn sàng:** LLM là **cổng ra** (`LanguageModelPort`, `EmbeddingPort` trong `port.out`); AI agent là **cổng vào** mới (`adapter.in.agent`, `adapter.in.mcp`) gọi **đúng các use case đã có**. Domain không phải sửa.

| Mốc | Website có | Kỹ thuật | Đo bằng |
|---|---|---|---|
| **M10** | Tìm kiếm ngữ nghĩa (SRCH-08), tóm tắt review (REV-03), tự gắn cờ review vi phạm (REV-08), gợi ý size (PDP-08) | Embedding + pgvector, hybrid search (BM25 + vector, Reciprocal Rank Fusion), structured output, batch + cache | nDCG@10 trên 100 truy vấn có nhãn; precision/recall cho kiểm duyệt; chi phí/1.000 request |
| **M11** | Trợ lý CSKH dựa trên bài trợ giúp (HLP-06), copilot viết mô tả sản phẩm (ADM-14) | RAG: chunking, retrieval, rerank, trích nguồn; human-in-the-loop | Faithfulness, context recall; tỉ lệ chuyển cho người |
| **M12** | AI shopping agent: tìm, chọn size, thêm giỏ, áp voucher, tra đơn; MCP server | Tool calling gọi `port.in`; xác nhận trước mọi hành động có tác dụng phụ; chống prompt injection; giới hạn bước và chi phí; trace theo chuẩn OpenTelemetry GenAI | Tỉ lệ hoàn thành nhiệm vụ trên bộ kịch bản; **diff không chạm `domain/` và `application/`** |

## Mở rộng sau M12

| Mảng | Trên STRIDE |
|---|---|
| Data Engineering | CDC (Debezium) → warehouse → dbt → dashboard doanh thu, funnel |
| ML | "Thường mua cùng", "Dành cho bạn"; A/B test bằng feature flag |
| SRE / Platform | Autoscaling, chaos tự động, FinOps |
| Mobile | App React Native dùng chung API |

---

## Bản đồ phủ kiến thức (G1–G10)

| | M1 | M2 | M3 | M4 | M5 | M6 | M7 | M8 | M9 |
|---|---|---|---|---|---|---|---|---|---|
| G1 Công cụ | ●●● | | ● | | | | | | ● |
| G2 Quy trình | ● | | | | ●● | | | | |
| G3 Thiết kế | ●● | ●● | ●●● | ●● | ● | | | ● | |
| G4 Backend | ●● | ●●● | ● | ●●● | ●● | ●● | | | |
| G5 Kiểm thử | ●● | ● | ●● | ●● | ●● | | | | |
| G6 DevOps | ●●● | | | | ●● | | | ● | |
| G7 Giám sát | | | | | ● | ●●● | | | ●● |
| G8 Bảo mật | | | | ●● | ● | | ●●● | | |
| G9 System design | | | | | ● | ● | | ●●● | |
| G10 Kỹ năng mềm | | | | | | | | | ●●● |

## Bộ bằng chứng cho portfolio
1. URL staging/production + README có sơ đồ kiến trúc và badge CI/coverage.
2. `docs/`: PRD, SRS, C4, 10 ADR (tư duy trước khi code).
3. Báo cáo benchmark khóa tồn kho (M4) và release (M8).
4. Dashboard Grafana + postmortem (M6, M9).
5. Threat model (M7).
6. PR "thêm AI agent mà không sửa domain" (M12).
7. Case study 2–3 trang: bài toán → quyết định → số đo → bài học.
