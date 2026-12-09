# Architecture — STRIDE

| | |
|---|---|
| **Phiên bản** | 1.2 · 09/12/2026 |
| **Khung** | arc42 rút gọn + mô hình C4 (bài [G3.06](../../../LearningSE/Lessons/gd3-thiet-ke/06-uml-c4-erd.md)) |
| **Cấu trúc code chuẩn** | [CODE-STRUCTURE.md](CODE-STRUCTURE.md): package, luật phụ thuộc, ví dụ một use case đi từ đầu đến cuối |
| **Liên quan** | [TECH-STACK](TECH-STACK.md) · [DOMAIN-MODEL](DOMAIN-MODEL.md) · [ADR](adr/README.md) · [SRS](../product/SRS.md) |

---

## 1. Mục tiêu kiến trúc (lấy từ NFR)

| # | Thuộc tính | Kịch bản đo được | Yêu cầu gốc |
|---|---|---|---|
| Q1 | **Đúng đắn khi có tranh chấp** | 100 request đồng thời mua SKU chỉ còn 1 đơn vị → đúng 1 đơn thành công, `available` không âm | NFR-03, US-05 |
| Q2 | **Dễ thay đổi** | Thêm cổng MoMo → 0 dòng sửa trong `ordering` (chỉ thêm adapter trong `payment`); thêm kênh AI agent → 0 dòng sửa trong mọi `domain`/`application` | NFR-12 |
| Q3 | **Ranh giới module rõ** | Module chỉ dùng `api` công khai của module khác; đồ thị phụ thuộc không có vòng (§5.3); kiểm tra tự động trong CI | Q2, khả năng tách service ở M8 |
| Q4 | **Hiệu năng đọc** | PLP p95 < 200 ms ở 1.000 rps | NFR-01 |

**Đánh đổi chấp nhận:** chưa scale được từng phần độc lập (vì là monolith), để đổi lấy sự đơn giản và transaction cục bộ ([ADR-0001](adr/0001-modular-monolith.md)).

## 2. Ràng buộc
- Java 25 LTS, Spring Boot 4.x, Spring Modulith, PostgreSQL. Một người phát triển.
- **Lõi (domain + application) độc lập với framework**: không import Spring, JPA hay Jackson ([ADR-0002](adr/0002-hexagonal-package-structure.md)).
- Không lưu dữ liệu thẻ (thanh toán qua redirect của cổng).
- Địa chỉ hành chính VN 2 cấp ([ADR-0008](adr/0008-vietnam-address-two-level.md)).

## 3. Ngữ cảnh hệ thống (C4 — Level 1)

```mermaid
flowchart LR
    guest([Khách / Khách hàng])
    staff([Nhân viên: Merchandiser, OrderOps, CS, Admin])
    stride[[STRIDE<br/>E-commerce platform]]
    vnpay[(VNPay)]
    ghn[(GHN)]
    mail[(Email / SMS provider)]
    google[(Google OIDC)]
    einv[(Hóa đơn điện tử)]
    llm[(LLM provider · M10+)]

    guest -- "duyệt, mua, theo dõi đơn" --> stride
    staff -- "quản trị" --> stride
    stride -- "tạo giao dịch / nhận IPN" --> vnpay
    stride -- "tạo vận đơn / webhook" --> ghn
    stride -- "gửi thông báo" --> mail
    guest -- "đăng nhập" --> google
    stride -- "xuất hóa đơn" --> einv
    stride -- "embedding, chat" --> llm
```

## 4. Container (C4 — Level 2)

```mermaid
flowchart TB
    browser([Trình duyệt])
    cdn[CDN<br/>ảnh, static · M8 thêm WAF]
    subgraph STRIDE
      nginx[Nginx<br/>edge reverse proxy<br/>TLS · routing · gzip · rate limit · LB]
      web[Next.js SSR<br/>storefront + admin]
      api[Spring Boot API<br/>modular monolith]
      pg[(PostgreSQL<br/>một schema mỗi module)]
      redis[(Redis<br/>cache, rate limit)]
      mq[(RabbitMQ · M6)]
      os[(OpenSearch · M8)]
      s3[(Object storage<br/>ảnh sản phẩm)]
    end
    browser -- HTTPS --> nginx
    browser -- ảnh --> cdn --> s3
    nginx -- "/" --> web
    nginx -- "/api/" --> api
    web -- "SSR gọi API (mạng nội bộ)" --> api
    api --> pg
    api --> redis
    api -. "outbox → integration events" .-> mq
    api -. "projection" .-> os
```

| Container | Công nghệ | Trách nhiệm |
|---|---|---|
| **Nginx** | Nginx | Điểm vào duy nhất: TLS, định tuyến `/` ↔ `/api/`, nén, cache static, chặn request quá nhanh, chia tải ([ADR-0010](adr/0010-nginx-edge-reverse-proxy.md)) |
| Web | Next.js | Render trang (SSR/ISR), UI tương tác; không chứa luật nghiệp vụ |
| API | Spring Boot | Toàn bộ nghiệp vụ, REST `/api/v1` |
| PostgreSQL | PostgreSQL 18 | Nguồn sự thật; outbox (`event_publication`) |
| Redis | Redis/Valkey | Cache-aside, rate limit theo user, session của khách vãng lai (tùy chọn) |

Công nghệ chi tiết và lý do: [TECH-STACK.md](TECH-STACK.md).

### 4.1 Deployment view

| Môi trường | Topology | Mục đích |
|---|---|---|
| **Local** | `docker compose -f deploy/compose.yaml up -d` (PostgreSQL; Redis thêm từ M2) + `./mvnw spring-boot:run` + `next dev` (proxy `/api` → `:8080`). Profile `full` chạy cả hệ thống sau Nginx | Phát triển |
| **Staging** (từ M1) | 1 VM: Nginx + `web` + `api` + Postgres + Redis (Docker Compose); deploy tự động khi merge `main` | Demo, E2E, smoke test |
| **Production MVP** (M5) | Như staging; Postgres managed có backup (RPO ≤ 15 phút); CDN cho ảnh; deploy **blue-green**: chạy `api-green`, chờ readiness, đổi `upstream` của Nginx, `nginx -s reload`, tắt `api-blue` (NFR-13) | Chạy thật |
| **Scale** (M8) | CDN/WAF → Nginx (hoặc Gateway API trên Kubernetes) → `api` × N, `web` × N; Postgres primary + read replica; Redis managed; RabbitMQ; OpenSearch | Sale/release 1.000 rps |

```
                Production MVP (1 VM)                                  Scale (M8)
 Internet ─► Nginx :443 ─┬─► web :3000                Internet ─► CDN/WAF ─► Nginx / Gateway ─┬─► web ×2
                         └─► api :8080 ─► Postgres                                             └─► api ×3 ─► Postgres (primary + replica)
                                        └► Redis                                                           ├► Redis · RabbitMQ
                                                                                                           └► OpenSearch
```

**Vì sao chưa thấy nhiều instance:** ở MVP, một instance `api` xử lý được tải ước lượng (~50 rps ngày thường). Nginx vẫn có mặt từ M1 vì vai trò TLS và định tuyến; vai trò **load balancer** chỉ được bật ở M8, khi có nhiều instance (blue-green ở M5 chỉ là đổi upstream, không chia tải). Trước khi có đăng nhập (M2–M3), Nginx chặn `/admin` và `/api/v1/admin/` bằng basic auth (ADM-15). Để scale ngang được, app phải **stateless** ngay từ đầu: không giữ session trong bộ nhớ (dùng JWT/Redis), không lưu file trên đĩa local (dùng object storage), job định kỳ dùng `SKIP LOCKED`/ShedLock để không chạy trùng.

## 5. Bounded context

### 5.1 Phân loại (strategic design)

| Module | Loại | Vì sao là một context riêng |
|---|---|---|
| `ordering` | **Core** | Máy trạng thái đơn, hủy/trả từng phần, điều phối checkout |
| `inventory` | **Core** | Bất biến `0 ≤ reserved ≤ onHand` dưới tranh chấp cao; nhịp ghi khác catalog |
| `promotion` | **Core** | Luật voucher phức tạp, đổi theo chiến dịch |
| `catalog` | Supporting | Mẫu → phối màu → size, giá và giá sale, danh mục; đọc nhiều, ghi ít |
| `shopping` | Supporting | Giỏ và wishlist: vòng đời ngắn, không giữ hàng |
| `payment` | Generic | Tích hợp cổng, idempotency của IPN |
| `customer` | Generic | Tài khoản, sổ địa chỉ, consent |
| `review` | Supporting | Đánh giá, kiểm duyệt |
| `content` | Generic | FAQ, banner, trang tĩnh, cửa hàng (CRUD) |
| `loyalty` *(M6)* | Supporting | Sổ điểm, hạng; chạy theo sự kiện |
| `notification` *(M5)* | Generic | Email theo sự kiện (M5: in-process; M6: qua RabbitMQ, thêm SMS) |
| `assistant` *(M10)* | Supporting | AI: RAG, agent |

**Chưa tách:** `shipping` là một outbound port trong `ordering` cho tới M6; `search` là read model trong `catalog` cho tới M8; giá niêm yết và giá sale nằm trong `catalog` vì luôn đổi cùng sản phẩm. Nguyên tắc: chỉ tách khi có **luật riêng, dữ liệu riêng và nhịp thay đổi riêng**.

**Module CRUD** (`content`, một phần `customer`) được phép làm mỏng: không có application service phức tạp, domain chỉ là record. Không ép đủ hexagon lên chỗ không có nghiệp vụ.

### 5.2 Context map

```mermaid
flowchart LR
    catalog[catalog<br/>OHS: CatalogApi]
    inventory[inventory<br/>OHS: InventoryApi]
    promotion[promotion<br/>OHS: PromotionApi]
    customer[customer<br/>OHS: CustomerApi]
    payment[payment<br/>OHS: PaymentApi]
    shopping[shopping<br/>OHS: CartApi]
    ordering[ordering<br/>OHS: OrderingApi]
    review[review]
    loyalty[loyalty · M6]
    notification[notification · M5]
    vnpay[(VNPay)]
    ghn[(GHN)]

    catalog -- "giá, thông tin SKU" --> shopping
    inventory -- "còn hàng?" --> shopping
    promotion -- "evaluate" --> shopping
    customer -- "hạng hội viên" --> shopping
    catalog --> ordering
    inventory -- "reserve/commit/release" --> ordering
    promotion -- "evaluate/redeem/revoke" --> ordering
    shopping -- "giỏ, xóa giỏ" --> ordering
    customer -- "địa chỉ, hạng" --> ordering
    payment -- "initiate/status/refund + event PaymentSucceeded" --> ordering
    ordering -- "đã nhận hàng?" --> review
    ordering == "event OrderDelivered, ReturnApproved" ==> loyalty
    customer --> loyalty
    promotion -- "phát voucher chào mừng" --> loyalty
    ordering == "events" ==> notification
    payment == "events" ==> notification
    payment -- ACL --> vnpay
    ordering -- ACL --> ghn
```

Mũi tên đi **từ upstream (bên cung cấp) sang downstream (bên dùng)**, quan hệ **Customer–Supplier**. Mỗi upstream công bố một **Open Host Service** (package `api`: interface + DTO + integration event = *published language*). Downstream gọi nó qua **port của chính mình** + adapter: đây là **anti-corruption layer**. Đường `==>` là integration event bất đồng bộ.

### 5.3 Hướng phụ thuộc: không có vòng

Một module **phụ thuộc** module khác khi nó gọi `api` **hoặc nghe integration event** của module đó (Spring Modulith tính cả hai). Đồ thị phải không có vòng, nếu không `ApplicationModules.verify()` fail.

| Module | Phụ thuộc vào (gọi `api` / nghe event) |
|---|---|
| `catalog`, `inventory`, `promotion`, `customer`, `payment`, `content` | Không module nghiệp vụ nào (lá của đồ thị) |
| `shopping` | catalog, inventory, promotion, customer |
| `ordering` | catalog, inventory, promotion, shopping, customer, payment (api + event `PaymentSucceeded/Failed`) |
| `review` | ordering, customer |
| `notification` *(M5)* | event của ordering, payment, inventory; customer |
| `loyalty` *(M6)* | event của ordering; customer (ghi hạng vào hồ sơ); promotion (phát voucher) |
| `assistant` *(M10)* | `api` của catalog, shopping, ordering, content |

Hệ quả thiết kế:
- **`ordering` là bên điều phối.** Những việc mà module upstream phải làm khi đơn thay đổi (xóa giỏ, nhả tồn kho, hoàn lượt voucher, khởi tạo/hoàn tiền thanh toán) được `ordering` **gọi đồng bộ qua port**, trong cùng transaction. Upstream không nghe event của `ordering`, vì như vậy sẽ thành vòng.
- **Integration event chỉ chảy xuống các module "lá phía dưới"** (`notification`, `loyalty`, sau này là invoicing, search projection), là những module không bị ai phụ thuộc.
- **Hạng hội viên** do `loyalty` ghi vào hồ sơ `customer`; `ordering`, `shopping` đọc từ `customer` (BR-02), và **truyền hạng vào** `promotion.evaluate` (promotion không tự hỏi loyalty). Nhờ vậy `loyalty` vẫn chạy theo sự kiện mà không tạo vòng.

## 6. Cấu trúc một module (C4 — Level 3)

Chi tiết và code mẫu ở [CODE-STRUCTURE.md](CODE-STRUCTURE.md). Tóm tắt:

```
com.stride
├── sharedkernel/          Shared Kernel (Java thuần): Money, AggregateRoot, DomainEvent, DomainException…
├── platform/              Kỹ thuật xuyên suốt (Spring): web errors, persistence, outbox, security, observability, clock
└── <context>/             một bounded context = một Spring Modulith module
    ├── api/               ★ PUBLIC duy nhất: <Context>Api, DTO, integration event
    ├── domain/            ◆ Java thuần: aggregate, value object, domain event, domain service, repository (interface)
    ├── application/       ◆ Java thuần: port/in (use case), port/out (cổng ra), service (cài use case)
    ├── adapter/
    │   ├── in/            web (REST), event (listener), scheduler (job), api (cài <Context>Api)
    │   └── out/           persistence (JPA/JDBC), <hệ ngoài> (vnpay, ghn), <module khác> (gọi api của nó)
    └── config/            Spring wiring: @Bean cho service, cấu hình riêng của module
```
◆ = lõi, không phụ thuộc framework · ★ = thứ duy nhất module khác được nhìn thấy.

### 6.1 Luật phụ thuộc (CI fail nếu vi phạm)

```
adapter ──► application ──► domain ──► sharedkernel
   │             ▲
config ──────────┘   (config được thấy mọi thứ trong module để nối dây)
adapter.out.<x> ──► <module khác>.api   (cách duy nhất để gọi sang module khác)
```

| # | Luật | Công cụ |
|---|---|---|
| D1 | `domain` chỉ phụ thuộc JDK + `sharedkernel` | ArchUnit |
| D2 | `application` chỉ phụ thuộc `domain`, `sharedkernel`, và annotation `jakarta.transaction.Transactional` | ArchUnit |
| D3 | `adapter` không bị `domain`/`application` phụ thuộc ngược | ArchUnit |
| D4 | Module chỉ được dùng package `api` của module khác | Spring Modulith `verify()` + ArchUnit |
| D5 | Không có vòng phụ thuộc giữa các module | Spring Modulith |
| D6 | `api` chỉ phụ thuộc `sharedkernel` (DTO là record, không lộ domain) | ArchUnit |
| D7 | `sharedkernel` không phụ thuộc module nào và không phụ thuộc framework | ArchUnit |
| D8 | Controller chỉ nằm trong `adapter.in.web`; JPA entity chỉ nằm trong `adapter.out.persistence` | ArchUnit |

## 7. Runtime view

### 7.1 Đặt hàng (PlaceOrder) ở MVP

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant W as adapter.in.web<br/>CheckoutController
    participant S as application<br/>PlaceOrderService
    participant ID as port.out<br/>IdempotencyStore
    participant CA as CartPort<br/>→ shopping.api
    participant PR as PricingPort<br/>→ catalog.api
    participant PM as PromotionPort<br/>→ promotion.api
    participant IN as InventoryPort<br/>→ inventory.api
    participant PA as PaymentPort<br/>→ payment.api
    participant R as domain<br/>OrderRepository

    C->>W: POST /api/v1/orders (Idempotency-Key: K)
    W->>S: placeOrder(PlaceOrderCommand)
    Note over S: @Transactional: một transaction PostgreSQL
    S->>ID: begin(K, requestHash)
    alt K đã hoàn tất trước đó
        ID-->>S: orderId cũ → trả lại đơn cũ (body khác → 409)
    end
    S->>CA: cartOf(owner)
    S->>PR: quote(skus, now) → giá áp dụng, cờ loại trừ
    S->>PM: evaluate(voucherCode, lines, tier) → phân bổ giảm giá
    S->>S: Order.place(...)  ← mọi luật nằm trong aggregate
    S->>IN: reserve(orderId, lines)
    alt không đủ hàng
        IN-->>S: InsufficientStock → rollback toàn bộ (K cũng không được lưu)
    end
    opt COD
        S->>IN: commit(orderId)  ← đơn CONFIRMED ngay
    end
    S->>PM: redeem(voucherCode, orderId)
    S->>PA: initiate(orderId, amount, option) → RedirectInstruction (ONLINE) / chờ thu (COD)
    S->>CA: clear(owner)
    S->>R: save(order)
    S->>ID: complete(K, orderId)
    Note over S: domain event OrderPlaced → integration event, lưu vào event publication registry trong cùng transaction
    S-->>W: PlacedOrder
    W-->>C: 201 {order, nextAction: REDIRECT url | NONE}
    Note over S: sau commit → notification gửi email xác nhận
```

**Vì sao chỉ một transaction:** mọi module dùng chung một PostgreSQL (mỗi module một schema), nên transaction cục bộ đã đủ để mọi bước cùng thành công hoặc cùng thất bại, không cần saga ([ADR-0005](adr/0005-checkout-local-transaction.md)). Lộ trình gỡ: M8 tách `payment` ra service riêng → saga + outbox.

### 7.2 Giữ hàng không bán vượt
`inventory` thực thi luật `StockItem.reserve` bằng **câu UPDATE có điều kiện, nguyên tử** ([ADR-0004](adr/0004-inventory-atomic-conditional-update.md)):

```sql
UPDATE inventory.stock_item
   SET reserved = reserved + :qty, version = version + 1
 WHERE sku = :sku AND on_hand - reserved >= :qty;
-- 0 dòng bị ảnh hưởng ⇒ InsufficientStockException
```

### 7.3 Hết hạn giữ hàng (BR-13, PAY-04)
`ordering.adapter.in.scheduler.ExpirePendingOrdersJob` (30 giây/lần) → use case `ExpirePendingOrders` → lấy đơn `PENDING_PAYMENT` quá 15 phút bằng `FOR UPDATE SKIP LOCKED LIMIT 100` → với mỗi đơn hỏi `PaymentPort.status(orderId)` (payment truy vấn VNPay):
- đã thanh toán → `order.confirmPayment()` + `inventory.commit` (IPN bị mất nhưng tiền đã vào);
- chưa thanh toán → `order.expire()` + `inventory.release` + `promotion.revoke` + `payment.cancel`.

`SKIP LOCKED` cho phép nhiều instance chạy job cùng lúc mà không xử lý trùng một đơn.

### 7.4 IPN VNPay
`payment.adapter.in.web.VnpayIpnController` → `VnpayCallbackVerifier` (adapter, kiểm checksum **trước** khi đọc dữ liệu) → `ConfirmPaymentUseCase` (idempotent theo mã giao dịch) → domain event `PaymentSucceeded` → integration event → `ordering.adapter.in.event.PaymentEventsListener` → `ConfirmOrderUseCase` → `order.confirmPayment()` + `inventory.commit`.

**IPN đến muộn** (Payment đã bị hủy vì đơn hết hạn): `payment` tự ghi nhận tiền rồi tạo `Refund` toàn phần (US-04 AC6), không cần hỏi `ordering`.

## 8. Khái niệm xuyên suốt

| Chủ đề | Quyết định |
|---|---|
| **Lỗi** | Domain ném `DomainException` có `ErrorCode` (mỗi module một enum). `platform.web` là nơi duy nhất đổi lỗi thành HTTP: RFC 9457 Problem Details + `code` ([API-GUIDELINES](../api/API-GUIDELINES.md)) |
| **Kiểm dữ liệu** | Hình dạng ở web request DTO (Bean Validation) → 400. Luật nghiệp vụ ở domain → 409/422 |
| **Transaction** | Ranh giới nằm ở application service (`jakarta.transaction.Transactional`); một use case = một transaction = sửa **một aggregate** (ngoại lệ có chủ đích: PlaceOrder, ADR-0005) |
| **Thời gian** | Inject `java.time.Clock` vào service; lưu `timestamptz` UTC; hiển thị `Asia/Ho_Chi_Minh` |
| **Tiền** | `Money(long vnd)` trong shared kernel; cột `bigint` ([ADR-0007](adr/0007-money-as-long-vnd.md)) |
| **ID** | Typed ID là record (`OrderId(UUID)`), UUIDv7 sinh trong code; mã hiển thị (`OrderNumber`) tách riêng |
| **Persistence** | Mỗi module một schema; Flyway `db/migration/<module>`; `ddl-auto=validate`; optimistic lock `version`; JPA entity tách khỏi domain model, có mapper |
| **Đọc** | Ghi qua aggregate + repository. Đọc danh sách (PLP, admin) qua `port.out.*ReadModel` + JDBC trả thẳng DTO (CQRS nhẹ, cùng DB) |
| **Sự kiện** | *Domain event*: aggregate ghi lại, nội bộ module. *Integration event*: record trong `api.event`, là hợp đồng giữa các module, chỉ chảy theo hướng §5.3. Ở MVP dùng Spring Modulith event publication registry (outbox trong DB); M6 đẩy ra RabbitMQ ([ADR-0003](adr/0003-module-communication.md)) |
| **Idempotency** | Header `Idempotency-Key` cho POST quan trọng; `IdempotencyStore` có unique key |
| **Bảo mật** | Spring Security ở `platform.security`. M4: đăng nhập email, JWT 15 phút + refresh xoay vòng trong cookie `HttpOnly`, vai trò `CUSTOMER`/`ADMIN`. M7: Google OIDC, RBAC đầy đủ, mã hóa cột PII |
| **Quan sát** *(M6)* | Log JSON + `traceId`; OpenTelemetry; Micrometer → Prometheus; dashboard RED mỗi module |
| **Cấu hình** | 12-factor: secret chỉ lấy từ biến môi trường; profile `local`, `test`, `staging`, `prod` |
| **Cache** | Cache-aside ở adapter (không ở domain): PDP view, cây danh mục; xóa cache theo integration event |

## 9. Quyết định kiến trúc

| ADR | Quyết định |
|---|---|
| [0001](adr/0001-modular-monolith.md) | Modular monolith (Spring Modulith), một deployable |
| [0002](adr/0002-hexagonal-package-structure.md) | Cấu trúc hexagonal chuẩn, lõi độc lập framework |
| [0003](adr/0003-module-communication.md) | Giao tiếp giữa module: `api` đồng bộ + integration event qua outbox |
| [0004](adr/0004-inventory-atomic-conditional-update.md) | Tồn kho: UPDATE có điều kiện, nguyên tử |
| [0005](adr/0005-checkout-local-transaction.md) | Checkout trong một transaction cục bộ ở MVP; saga ở M8 |
| [0006](adr/0006-api-first-nextjs.md) | API-first; frontend Next.js SSR |
| [0007](adr/0007-money-as-long-vnd.md) | Tiền là `long` VND |
| [0008](adr/0008-vietnam-address-two-level.md) | Địa chỉ hành chính 2 cấp, dữ liệu có phiên bản |
| [0009](adr/0009-search-postgres-first.md) | Tìm kiếm: PostgreSQL FTS + `unaccent` trước, OpenSearch ở M8 |
| [0010](adr/0010-nginx-edge-reverse-proxy.md) | Nginx làm edge reverse proxy từ bản deploy đầu tiên |

## 10. Nợ kỹ thuật đã biết

| # | Nội dung | Lý do chấp nhận | Trả nợ khi |
|---|---|---|---|
| TD-1 | Các module chung một DB; checkout dùng một transaction cục bộ | Đơn giản, nhất quán mạnh | M8: tách payment, dùng saga |
| TD-2 | Tìm kiếm bằng PostgreSQL FTS | Đủ cho 3.000 SKU | p95 > 200 ms hoặc cần fuzzy/synonym |
| TD-3 | Một kho | Chưa có yêu cầu | Khi có click & collect |
