# Code Structure — DDD + Hexagonal + Clean Architecture (chuẩn của STRIDE)

> Tài liệu **chuẩn** cho cấu trúc code backend. Mọi module tuân theo; CI kiểm tra tự động (§9).
> Lý do của từng lựa chọn: [ADR-0002](adr/0002-hexagonal-package-structure.md). Lý thuyết nền: bài [G3.07](../../../LearningSE/Lessons/gd3-thiet-ke/07-kien-truc-phan-tang.md), [G3.09](../../../LearningSE/Lessons/gd3-thiet-ke/09-ddd.md), [G3.02](../../../LearningSE/Lessons/gd3-thiet-ke/02-dependency-injection.md).
> Code viết bằng tiếng Anh, tài liệu viết bằng tiếng Việt.

---

## 1. Ba ý tưởng, một cấu trúc

| Trường phái | Câu hỏi nó trả lời | Thể hiện trong code |
|---|---|---|
| **DDD** (Evans, Vernon) | Chia hệ thống ở đâu? Luật nằm ở đâu? | Mỗi **bounded context** là một module (package gốc). Luật nằm trong **aggregate** và **value object**. **Repository** là khái niệm của domain |
| **Hexagonal** (Cockburn) | Lõi nói chuyện với thế giới thế nào? | **Port** do lõi sở hữu: `port.in` (ai gọi vào: command, query, result; bản thân use case là class cụ thể trong `service`), `port.out` (lõi gọi ra, **luôn** là interface: chỗ đảo mũi tên). **Adapter** cài port, **chia đôi đối xứng**: `adapter.in` và `adapter.out` |
| **Clean** (Martin) | Phụ thuộc theo hướng nào? | Chỉ **hướng vào trong**: `adapter → application → domain`. Lõi không biết framework |

```
                 adapter.in                          adapter.out
        ┌──────────────────────┐            ┌──────────────────────────┐
 HTTP ─►│ web/OrderController  │            │ persistence/OrderJpa…    │─► PostgreSQL
 Event ►│ event/PaymentListener│            │ inventory/InventoryAdapter│─► inventory.api
 Cron ─►│ scheduler/ExpireJob  │            │ ghn/GhnShippingAdapter   │─► GHN
 Module►│ api/OrderingApiAdapter│            │ event/IntegrationEvents… │─► outbox
        └──────────┬───────────┘            └────────────▲─────────────┘
                   │ gọi port.in                         │ cài port.out / repository
        ┌──────────▼─────────────── application ─────────┴─────────────┐
        │  port.in: PlaceOrderCommand…   service: PlaceOrderService     │
        │  port.out: InventoryPort, PricingPort, ShippingPort…          │
        │        ┌────────────────── domain ───────────────────┐        │
        │        │ Order (aggregate root), OrderLine, Money…    │        │
        │        │ OrderRepository (interface), OrderPlaced…    │        │
        │        └──────────────────────────────────────────────┘       │
        └───────────────────────────────────────────────────────────────┘
```

## 2. Cây thư mục

### 2.1 Toàn ứng dụng

```
backend/
├── pom.xml                                   một Maven module; ranh giới ép bằng Spring Modulith + ArchUnit
└── src/
    ├── main/java/com/stride/
    │   ├── StrideApplication.java
    │   ├── sharedkernel/                      Shared Kernel: Java thuần, rất ít, rất ổn định
    │   │   ├── domain/        AggregateRoot, DomainEvent, DomainEventPublisher, Money
    │   │   └── error/         ErrorCode, ErrorCategory, DomainException, NotFoundException, ConflictException, BusinessRuleViolation
    │   ├── platform/                          kỹ thuật xuyên suốt, được dùng Spring
    │   │   ├── web/           ProblemDetailsHandler, ApiResponse, PageResponse
    │   │   ├── persistence/   BaseJpaEntity (audit + version), UuidV7Generator, JpaConfig
    │   │   ├── event/         SpringDomainEventPublisher, Modulith outbox config
    │   │   ├── security/      (M4) SecurityConfig, JWT, CurrentUser · (M7) OIDC, RBAC
    │   │   ├── observability/ (M6) tracing, MDC, metrics
    │   │   ├── scheduling/    @EnableScheduling (một lần cho cả app)
│   │   └── time/          ClockConfig
    │   ├── catalog/  inventory/  promotion/  shopping/  ordering/  payment/  customer/  review/  content/
    │   └── (M5) notification/   (M6) loyalty/   (M10) assistant/
    ├── main/resources/
    │   ├── application.yaml  application-local.yaml …
    │   └── db/migration/<module>/V1__init.sql …
    └── test/java/com/stride/                  cùng cây với main
        └── ArchitectureTest.java, ModularityTest.java
```

### 2.2 Một bounded context (ví dụ `ordering`)

```
ordering/
├── package-info.java                          @ApplicationModule(displayName = "Ordering")
│
├── api/                                       ★ PUBLIC: thứ duy nhất module khác được dùng
│   ├── package-info.java                      @NamedInterface("api")
│   ├── OrderingApi.java                       interface: hàm đồng bộ cho module khác (ví dụ hasReceived(customerRef, articleCode))
│   ├── dto/                                   OrderSummaryDto…  (record, kiểu đơn giản)
│   └── event/                                 OrderPlacedIntegrationEvent, OrderDeliveredIntegrationEvent… (hợp đồng, có version)
│
├── domain/                                    ◆ Java thuần
│   ├── model/
│   │   ├── order/                             gom theo aggregate
│   │   │   ├── Order.java                     aggregate root
│   │   │   ├── OrderLine.java                 entity bên trong aggregate
│   │   │   ├── OrderId.java  OrderNumber.java value object (record)
│   │   │   ├── OrderStatus.java               enum + luật chuyển trạng thái
│   │   │   ├── ShippingAddress.java  PriceSnapshot.java
│   │   │   └── OrderRepository.java           interface repository (ngôn ngữ domain)
│   │   └── returns/
│   │       ├── ReturnRequest.java  ReturnRequestId.java  ReturnStatus.java
│   │       └── ReturnRequestRepository.java
│   ├── event/                                 OrderPlaced, OrderCancelled, OrderDelivered… (domain event, record)
│   ├── service/                               domain service: luật cần nhiều aggregate hoặc không thuộc aggregate nào
│   │   └── RefundCalculator.java              (ví dụ: tính tiền hoàn khi trả một phần + voucher, BR-17)
│   └── exception/
│       ├── OrderingErrorCode.java             enum implements ErrorCode
│       └── OrderNotFoundException.java  InvalidOrderTransitionException.java  ReturnWindowExpiredException.java
│
├── application/                               ◆ Java thuần (+ jakarta.transaction.Transactional)
│   ├── port/
│   │   ├── in/                                đầu vào/đầu ra của use case (không có interface use case, G3.07 §4.4)
│   │   │   ├── PlaceOrderCommand.java  CancelOrderCommand.java …   (record)
│   │   │   └── result/                        PlacedOrder, OrderDetails, OrderListItem (record)
│   │   └── out/                               lõi cần gì từ bên ngoài, bằng ngôn ngữ của lõi
│   │       ├── CartPort.java  PricingPort.java  PromotionPort.java  InventoryPort.java  CustomerPort.java  PaymentPort.java
│   │       ├── ShippingPort.java              (MVP: FakeShippingAdapter; M6: GHN)
│   │       ├── OrderReadModel.java            đọc danh sách, trả thẳng result DTO
│   │       ├── IdempotencyStore.java
│   │       └── OrderNumberGenerator.java
│   └── service/
│       ├── PlaceOrderService.java             use case = API của lõi (class cụ thể)
│       ├── CancelOrderService.java  ConfirmOrderService.java  RequestReturnService.java
│       └── OrderQueryService.java             các hàm đọc gom lại: getOrder, listMyOrders…
│
├── adapter/
│   ├── in/
│   │   ├── web/                               REST
│   │   │   ├── CheckoutController.java  OrderController.java  AdminOrderController.java
│   │   │   ├── request/  PlaceOrderRequest.java …   (Bean Validation, toCommand())
│   │   │   └── response/ OrderResponse.java …       (static from(result))
│   │   ├── event/                             nghe integration event của module khác
│   │   │   └── PaymentEventsListener.java     @ApplicationModuleListener → ConfirmOrderService
│   │   ├── scheduler/
│   │   │   └── ExpirePendingOrdersJob.java
│   │   └── api/
│   │       └── OrderingApiAdapter.java        implements ordering.api.OrderingApi → gọi service
│   └── out/
│       ├── persistence/
│       │   ├── OrderJpaEntity.java  OrderLineJpaEntity.java
│       │   ├── OrderJpaRepository.java        Spring Data
│       │   ├── OrderPersistenceMapper.java
│       │   ├── OrderRepositoryAdapter.java    implements domain OrderRepository
│       │   ├── OrderJdbcReadModel.java     implements OrderReadModel (SQL tay)
│       │   └── IdempotencyStoreJdbcAdapter.java
│       ├── shopping/   CartAdapter.java       implements CartPort → shopping.api.CartApi   (ACL)
│       ├── catalog/    PricingAdapter.java    implements PricingPort → catalog.api.CatalogApi
│       ├── promotion/  PromotionAdapter.java
│       ├── inventory/  InventoryAdapter.java
│       ├── customer/   CustomerAdapter.java
│       ├── payment/    PaymentAdapter.java     implements PaymentPort → payment.api.PaymentApi
│       ├── shipping/   FakeShippingAdapter.java, (M6) ghn/GhnShippingAdapter.java + GhnClient
│       └── event/      OrderingIntegrationEventPublisher.java   domain event → integration event
│
└── config/
    └── OrderingConfig.java                    @Configuration: @Bean cho mọi service của module
```

**Tại sao gom `domain/model` theo aggregate** (`order/`, `returns/`) mà không theo loại (`entity/`, `vo/`): mở một thư mục là thấy trọn ranh giới nhất quán (consistency boundary) của aggregate đó, gồm cả repository của nó.

## 3. Mỗi tầng: chứa gì, cấm gì

| Tầng | Chứa | Được phụ thuộc | Cấm |
|---|---|---|---|
| `sharedkernel` | Khái niệm mọi context **cùng hiểu một nghĩa**: `Money`, `DomainEvent`, `AggregateRoot`, lỗi gốc | JDK | Framework; khái niệm riêng của một context (ví dụ `Sku` thuộc catalog/inventory, không nằm ở đây) |
| `domain` | Aggregate, entity, value object, domain event, domain service, repository interface, exception | JDK, `sharedkernel` | Spring, JPA, Jackson, Lombok, `application`, `adapter`, module khác |
| `application.port.in` | Command/query + result DTO (đầu vào/ra của use case) | `domain` (chỉ để nhận kiểu ID/VO nếu cần), `sharedkernel` | Trả aggregate ra ngoài |
| `application.port.out` | Interface cổng ra (module khác, hệ ngoài, read model, idempotency) | `domain`, `sharedkernel` | Kiểu của module khác, kiểu JPA/HTTP |
| `application.service` | Use case, mỗi use case một **class cụ thể** (một cài đặt thì không cần interface, G3.07 §4.4). Điều phối: **tải → gọi domain → lưu → phát event → trả result** | `port.in`, `port.out`, `domain`, `jakarta.transaction` | `if` nghiệp vụ (chuyển vào domain), Spring annotation; `final` khi có `@Transactional` (CGLIB cần tạo lớp con) |
| `adapter.in.*` | Dịch thế giới ngoài → command → gọi `service` | `application.port.in`, `application.service`, `platform`; từ `domain` chỉ typed ID, enum, hằng số (để dựng command và response) | Gọi thẳng repository; gọi method nghiệp vụ của aggregate; chứa logic |
| `adapter.out.*` | Cài `port.out`/repository bằng công nghệ cụ thể | `application.port.out`, `domain`, `<module khác>.api`, `platform`, Lombok (hạn chế) | Chứa luật nghiệp vụ |
| `api` | Interface + DTO + integration event công khai | `sharedkernel` | Lộ domain model; thay đổi phá tương thích mà không tăng version |
| `config` | Nối dây Spring | Mọi thứ trong module | Logic |

## 4. Shared kernel (tối thiểu)

```java
package com.stride.sharedkernel.domain;

/** Marker for things that happened in the domain. Past tense: OrderPlaced. */
public interface DomainEvent {
    java.time.Instant occurredAt();
}

/** Root of a consistency boundary. Collects events; the application service publishes them after saving. */
public abstract class AggregateRoot<ID> {
    private final java.util.List<DomainEvent> events = new java.util.ArrayList<>();

    public abstract ID id();

    protected final void raise(DomainEvent event) { events.add(event); }

    /** Returns and clears the pending events: each event is published exactly once. */
    public final java.util.List<DomainEvent> pullEvents() {
        var copy = java.util.List.copyOf(events);
        events.clear();
        return copy;
    }
}

/** Whole VND. Never negative. (ADR-0007) */
public record Money(long vnd) implements Comparable<Money> {
    public static final Money ZERO = new Money(0);
    public Money {
        if (vnd < 0) throw new IllegalArgumentException("money must be >= 0");
    }
    public static Money vnd(long amount) { return new Money(amount); }
    public Money plus(Money other) { return new Money(Math.addExact(vnd, other.vnd)); }
    public Money minus(Money other) { return new Money(Math.subtractExact(vnd, other.vnd)); }   // < 0 → constructor throws
    public Money times(int qty) { return new Money(Math.multiplyExact(vnd, qty)); }
    /** BR-14: percentage off, rounded DOWN to 1,000 VND. */
    public Money percentOffRoundedDown(int percent) {
        if (percent < 0 || percent > 100) throw new IllegalArgumentException("percent must be 0..100");
        long raw = Math.multiplyExact(vnd, 100 - percent) / 100;
        return new Money(raw - raw % 1_000);
    }
    public boolean isGreaterThanOrEqual(Money other) { return compareTo(other) >= 0; }
    @Override public int compareTo(Money o) { return Long.compare(vnd, o.vnd); }
}
```

```java
package com.stride.sharedkernel.error;

public enum ErrorCategory { VALIDATION, NOT_FOUND, CONFLICT, BUSINESS_RULE }

/** Each module: enum <Module>ErrorCode implements ErrorCode. code() is stable, clients branch on it. */
public interface ErrorCode {
    String code();          // ORDERING_INVALID_TRANSITION
    String message();       // safe to show to users (Vietnamese)
    ErrorCategory category();
}

public abstract class DomainException extends RuntimeException {
    private final ErrorCode errorCode;
    protected DomainException(ErrorCode errorCode, String detail) {
        super(detail == null ? errorCode.message() : detail);
        this.errorCode = errorCode;
    }
    public ErrorCode errorCode() { return errorCode; }
}
```

**Lỗi lập trình** (truyền `null`, vi phạm điều kiện đầu vào của constructor) ném `IllegalArgumentException` / `NullPointerException`, **không** phải `DomainException`. `DomainException` dành cho **luật nghiệp vụ** mà người dùng có thể vi phạm.

Trong code (từ M2-03a): `sharedkernel` là một module Spring Modulith kiểu **OPEN** (`package-info.java`), để mọi module dùng được các package con của nó. Thứ gì chỉ thêm khi use case đầu tiên cần: M2-03a có `error/`, `Money` tới ở M2-03b, `AggregateRoot` và `DomainEvent` ở M2-04. ID của aggregate hiện là UUIDv4 do use case sinh (`ProductModelId.random()`); `UuidV7Generator` ở cây trên được xét lại cùng phần hiệu năng M2.6.

## 5. Một use case đi từ đầu đến cuối: **Hủy đơn** (ORD-14, BR-18)

Thứ tự viết: **domain + test → application + test → adapter + test**.

### 5.1 Domain

```java
package com.stride.ordering.domain.model.order;

public final class Order extends AggregateRoot<OrderId> {
    private static final Money COD_LIMIT = Money.vnd(5_000_000);

    private final OrderId id;
    private final OrderNumber number;
    private final CustomerRef customer;
    private final List<OrderLine> lines;
    private final ShippingAddress address;
    private final PaymentOption paymentOption;   // COD | ONLINE: ordering does not know VNPay/MoMo
    private final OrderTotals totals;            // subtotal, discount, shipping fee, total
    private OrderStatus status;
    private final long version;                  // optimistic lock, carried through, never interpreted

    /** Factory: the only way to create a NEW order; checks every rule. */
    public static Order place(OrderId id, OrderNumber number, CustomerRef customer,
                              List<OrderLine> lines, ShippingAddress address,
                              PaymentOption option, Money discount, Money shippingFee, Instant now) {
        if (lines.isEmpty()) throw new EmptyOrderException();
        var totals = OrderTotals.of(lines, discount, shippingFee);
        if (option == PaymentOption.COD && totals.total().compareTo(COD_LIMIT) > 0) {
            throw new CodLimitExceededException(totals.total());             // BR-04
        }
        var status = option == PaymentOption.COD ? OrderStatus.CONFIRMED : OrderStatus.PENDING_PAYMENT;
        var order = new Order(id, number, customer, List.copyOf(lines), address, option, totals, status, 0);
        order.raise(new OrderPlaced(id, option, totals.total(), now));
        return order;
    }

    /** Rebuild from storage. No rules: stored data is already valid. Only adapter.out.persistence calls it. */
    public static Order reconstitute(OrderId id, OrderNumber number, CustomerRef customer, List<OrderLine> lines,
                                     ShippingAddress address, PaymentOption option, OrderTotals totals,
                                     OrderStatus status, long version) {
        return new Order(id, number, customer, lines, address, option, totals, status, version);
    }

    /** ORD-14: customer may cancel only before PROCESSING. Rule lives HERE, not in the service. */
    public void cancelByCustomer(CustomerRef requester, Instant now) {
        if (!customer.equals(requester)) throw new OrderNotFoundException(id);   // do not leak existence
        status = status.transitionTo(OrderStatus.CANCELLED);                     // BR-18 inside the enum
        raise(new OrderCancelled(id, CancelReason.CUSTOMER_REQUEST, now));
    }

    // getters only for what callers truly need; no setters
}
```

```java
public enum OrderStatus {
    PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, COMPLETED, CANCELLED, RETURNED_TO_SENDER;

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED = Map.of(
            PENDING_PAYMENT, Set.of(CONFIRMED, CANCELLED),
            CONFIRMED,       Set.of(PROCESSING, CANCELLED),
            PROCESSING,      Set.of(SHIPPED),
            SHIPPED,         Set.of(DELIVERED, RETURNED_TO_SENDER),
            DELIVERED,       Set.of(COMPLETED));

    public OrderStatus transitionTo(OrderStatus target) {
        if (!ALLOWED.getOrDefault(this, Set.of()).contains(target)) {
            throw new InvalidOrderTransitionException(this, target);
        }
        return target;
    }
}
```

```java
/** Repository = a collection of aggregates, in domain language. Implemented in adapter.out.persistence. */
public interface OrderRepository {
    Optional<Order> findById(OrderId id);
    Order save(Order order);
}
```

### 5.2 Application

```java
package com.stride.ordering.application.port.in;

public record CancelOrderCommand(OrderId orderId, CustomerRef requester) {
    public CancelOrderCommand {
        Objects.requireNonNull(orderId, "orderId");
        Objects.requireNonNull(requester, "requester");
    }
}
```

```java
package com.stride.ordering.application.service;

/** Plain Java, no interface (one implementation). Registered as a bean in OrderingConfig, so it stays framework-free. */
public class CancelOrderService {                     // not final: @Transactional needs a CGLIB subclass
    private final OrderRepository orders;
    private final InventoryPort inventory;
    private final PromotionPort promotion;
    private final PaymentPort payment;
    private final DomainEventPublisher events;
    private final Clock clock;

    public CancelOrderService(OrderRepository orders, InventoryPort inventory, PromotionPort promotion,
                              PaymentPort payment, DomainEventPublisher events, Clock clock) { … }   // no Lombok in the core

    @jakarta.transaction.Transactional
    public OrderDetails cancel(CancelOrderCommand cmd) {
        Order order = orders.findById(cmd.orderId())                  // 1. load
                .orElseThrow(() -> new OrderNotFoundException(cmd.orderId()));
        order.cancelByCustomer(cmd.requester(), clock.instant());     // 2. domain behaviour
        orders.save(order);                                           // 3. save
        inventory.release(order.id());                                //    port.out, same transaction (idempotent)
        promotion.revoke(order.id());                                 //    BR-16
        payment.cancelOrRefund(order.id());
        events.publish(order.pullEvents());                           // 4. events (recorded in the same tx)
        return OrderDetails.from(order);                              // 5. result, never the aggregate
    }
}
```
`DomainEventPublisher` là một interface trong `sharedkernel.domain`, được cài ở `platform.event` bằng `ApplicationEventPublisher`.

**Thấy `if` nghiệp vụ trong service** → chuyển vào aggregate hoặc domain service.

### 5.3 Adapter vào (web)

```java
package com.stride.ordering.adapter.in.web;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor                               // Lombok: allowed in adapters
class OrderController {
    private final CancelOrderService cancelOrder;
    private final CurrentCustomer currentCustomer;     // platform.security

    @PostMapping("/{orderId}/cancellation")
    ResponseEntity<ApiResponse<OrderResponse>> cancel(@PathVariable UUID orderId) {
        var result = cancelOrder.cancel(new CancelOrderCommand(new OrderId(orderId), currentCustomer.ref()));
        return ResponseEntity.ok(ApiResponse.of(OrderResponse.from(result)));
    }
}
```
Controller **không có logic**: HTTP → command → service → response. Mỗi endpoint vài dòng.

Kiểu trả về: trả thẳng `ApiResponse<…>` khi là 200 và không có header riêng; bọc `ResponseEntity<ApiResponse<…>>` chỉ khi cần status khác hoặc header (201 + `Location`, `Cache-Control`). Nhìn chữ ký là biết endpoint nào khác mặc định (`AdminProductController`, `CategoryController`).

### 5.4 Adapter ra (persistence)

```java
package com.stride.ordering.adapter.out.persistence;

@Component
@RequiredArgsConstructor
class OrderRepositoryAdapter implements OrderRepository {
    private final OrderJpaRepository jpa;
    private final OrderPersistenceMapper mapper;

    @Override public Optional<Order> findById(OrderId id) {
        return jpa.findById(id.value()).map(mapper::toDomain);       // mapper calls Order.reconstitute
    }

    @Override public Order save(Order order) {
        OrderJpaEntity entity = jpa.findById(order.id().value()).orElseGet(OrderJpaEntity::new);
        mapper.copyToEntity(order, entity);                           // keeps @Version
        return mapper.toDomain(jpa.save(entity));
    }
}
```
Mapper có thể là bean được inject (như trên) hoặc class tĩnh khi không cần phụ thuộc nào (`ProductModelPersistenceMapper`); chiều `toDomain` chỉ thêm khi có use case đầu tiên tải aggregate.

JPA entity là **mô hình lưu trữ**, không phải domain model: hai thứ thay đổi vì hai lý do khác nhau, nên tách và có mapper.

### 5.5 Adapter ra (gọi module khác — anti-corruption layer)

```java
package com.stride.ordering.adapter.out.inventory;

/** The ONLY class in ordering that knows the inventory module exists. */
@Component
@RequiredArgsConstructor
class InventoryAdapter implements InventoryPort {
    private final com.stride.inventory.api.InventoryApi inventoryApi;   // published interface

    @Override public void reserve(OrderId orderId, List<ReservationLine> lines) {
        try {
            inventoryApi.reserve(new ReserveStockRequest(orderId.value(), toApi(lines)));
        } catch (com.stride.inventory.api.InsufficientStockApiException e) {
            throw new OutOfStockForOrderException(fromApi(e.shortages()));   // translate to ordering's language
        }
    }
}
```

### 5.6 Config (nối dây)

```java
package com.stride.ordering.config;

@Configuration
class OrderingConfig {
    @Bean CancelOrderService cancelOrderService(OrderRepository orders, InventoryPort inventory,
                                                PromotionPort promotion, PaymentPort payment,
                                                DomainEventPublisher events, Clock clock) {
        return new CancelOrderService(orders, inventory, promotion, payment, events, clock);
    }
    // … one @Bean per use case
}
```
Spring vẫn tạo proxy transaction cho bean đăng ký bằng `@Bean` (Spring hỗ trợ `jakarta.transaction.Transactional`), nên application không cần import Spring.

## 6. Luồng dữ liệu qua các tầng

```
HTTP JSON ─► *Request (web, Bean Validation) ─toCommand()─► *Command (port.in)
                                                                │
                                         service tải aggregate, gọi hành vi
                                                                ▼
                                                     Aggregate (domain)
                                                                │
*Response (web) ◄─from()─ *Result / *Details (port.in.result) ◄─┘

Module khác ─► <Ctx>Api (api) ─► <Ctx>ApiAdapter (adapter.in.api) ─► port.in
port.out ─► adapter.out.<x> ─► <X>Api của module khác (DTO của X → kiểu của mình)
```

| Kiểu | Sống ở | Ai tạo |
|---|---|---|
| `*Request` / `*Response` | `adapter.in.web` | Jackson / controller |
| `*Command` / `*Query` | `application.port.in` | adapter in |
| `*Result`, `*Details`, `*ListItem` | `application.port.in.result` | service hoặc read model |
| Aggregate, VO, domain event | `domain` | domain |
| `*JpaEntity` | `adapter.out.persistence` | mapper |
| `*Dto`, `*IntegrationEvent` | `api` | adapter in.api / out.event |

## 7. Phía đọc (CQRS nhẹ)

| Cách | Khi nào | Port |
|---|---|---|
| Tải aggregate → result | Một đối tượng, cần luật domain (ví dụ ẩn đơn của người khác) | `OrderRepository.findById` |
| Read model: SQL trả thẳng DTO | Danh sách có lọc, sắp xếp, phân trang, JOIN; màn hình chỉ đọc | `port.out.OrderReadModel` → `OrderJdbcReadModel` |

Ví dụ đã có (M1): menu đọc cây danh mục qua `CategoryTreeReadModel` → `CategoryTreeJdbcReadModel`. Luật cây (`CategoryTree`) chỉ chạy khi ghi, nên dữ liệu xấu không làm hỏng trang của khách bằng lỗi 422.

PLP của catalog luôn dùng read model (bảng/view `catalog.article_tile` được làm mới khi `ProductPublished`/`ArticlePriceChanged`). M8: chuyển read model sang OpenSearch, chỉ đổi adapter.

## 8. Sự kiện

| Loại | Định nghĩa ở | Ai phát | Ai nghe | Giao |
|---|---|---|---|---|
| **Domain event** | `<ctx>.domain.event` | Aggregate `raise()` → service `publish()` | Chính module đó (`adapter.out.event` dịch sang integration event; listener nội bộ) | Đồng bộ, trong transaction |
| **Integration event** | `<ctx>.api.event` | `adapter.out.event.*IntegrationEventPublisher` | Module khác: `adapter.in.event.*Listener` với `@ApplicationModuleListener` | Sau commit, **có lưu** (Spring Modulith event publication registry = outbox) và retry; M6 có thể đẩy ra RabbitMQ |

Integration event là **hợp đồng**: chỉ thêm field, không đổi nghĩa; đổi phá tương thích thì tạo `V2`. Listener phải **idempotent** (có thể nhận lại). Nghe event của một module cũng là **phụ thuộc** vào module đó: chỉ nghe theo hướng cho phép ở [ARCHITECTURE §5.3](ARCHITECTURE.md), nếu không sẽ thành vòng.

## 9. Kiểm tra tự động

```java
@AnalyzeClasses(packages = "com.stride", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    @ArchTest static final ArchRule domain_is_pure =
        classes().that().resideInAPackage("..domain..")
            .should().onlyDependOnClassesThat().resideInAnyPackage(
                "java..", "..sharedkernel..", "..domain..");

    @ArchTest static final ArchRule application_is_framework_free =
        classes().that().resideInAPackage("..application..")
            .should().onlyDependOnClassesThat().resideInAnyPackage(
                "java..", "jakarta.transaction..", "..sharedkernel..", "..domain..", "..application..");

    @ArchTest static final ArchRule core_does_not_know_adapters =
        noClasses().that().resideInAnyPackage("..domain..", "..application..")
            .should().dependOnClassesThat().resideInAnyPackage("..adapter..", "..config..");

    @ArchTest static final ArchRule api_exposes_no_internals =
        classes().that().resideInAPackage("com.stride.*.api..")
            .and().doNotHaveSimpleName("package-info")       // carries @NamedInterface (Spring Modulith)
            .should().onlyDependOnClassesThat().resideInAnyPackage("java..", "..sharedkernel..", "com.stride.*.api..");

    @ArchTest static final ArchRule controllers_only_in_web_adapter =
        classes().that().areAnnotatedWith(RestController.class).should().resideInAPackage("..adapter.in.web..");

    @ArchTest static final ArchRule jpa_only_in_persistence_adapter =
        noClasses().that().resideOutsideOfPackages("..adapter.out.persistence..", "..platform.persistence..")
            .should().dependOnClassesThat().resideInAPackage("jakarta.persistence..");
}

class ModularityTest {
    @Test void modules_respect_boundaries() {
        ApplicationModules.of(StrideApplication.class).verify();   // only <module>.api is visible; no cycles
    }
    @Test void write_documentation() {
        new Documenter(ApplicationModules.of(StrideApplication.class)).writeModulesAsPlantUml();  // C4 component diagram, auto-generated
    }
}
```

**Lombok không kiểm được bằng ArchUnit** (annotation của Lombok có `RetentionPolicy.SOURCE`, biến mất sau khi biên dịch). Luật "cấm Lombok ở lõi" được ép bằng **Checkstyle** `IllegalImport` (`lombok`) chỉ áp cho các file trong `**/domain/**`, `**/application/**`, `**/api/**`, `sharedkernel/**`, chạy trong `./mvnw verify`.

## 10. Đặt tên

| Loại | Quy ước | Ví dụ |
|---|---|---|
| Aggregate / entity | Danh từ | `Order`, `OrderLine` |
| Value object | Danh từ, `record` | `Money`, `OrderId`, `ShippingAddress` |
| Typed ID | `<Aggregate>Id(UUID value)` | `OrderId` |
| Domain event | Quá khứ, không hậu tố | `OrderPlaced`, `StockReserved` |
| Integration event | `<Event>IntegrationEvent` | `OrderPlacedIntegrationEvent` |
| Repository | `<Aggregate>Repository` (domain) | `OrderRepository` |
| Use case | `<Verb><Noun>Service` (class cụ thể), hàm là động từ | `CancelOrderService.cancel(…)` |
| Use case đọc | `<Thứ>QueryService` (class cụ thể, không có interface port in, G3.07 §4.4) | `CategoryQueryService.visibleTree()`, `AdminProductQueryService.get(…)` |
| Port out | `<Thứ cần>Port` / `*ReadModel` / `*Store` | `InventoryPort`, `OrderReadModel` |
| Adapter | `<Port>Adapter` / `<Công nghệ><Port>Adapter`; read model: `<Thứ><Công nghệ>ReadModel` | `OrderRepositoryAdapter`, `GhnShippingAdapter`, `CategoryTreeJdbcReadModel` |
| Module API | `<Context>Api` + `<Context>ApiAdapter` | `InventoryApi` |
| Error code | `<MODULE>_<TÌNH_HUỐNG>` | `ORDERING_INVALID_TRANSITION` |
| Test | Câu camelCase mô tả hành vi, không gạch dưới (Checkstyle `MethodName`, G5.01 §6.2); `@DisplayName("[ID] …")` | `cancelByCustomerIsRejectedWhenAlreadyShipped` |
| Bảng | `<schema>.<danh từ số ít>` | `ordering.order_line` |
| URL | `/api/v1/<tài nguyên số nhiều>` | `/api/v1/orders/{id}/cancellation` |

## 11. Checklist

**Thêm một bounded context:** có trong ARCHITECTURE §5 kèm lý do · tạo `package-info` (`@ApplicationModule`) + `api/package-info` (`@NamedInterface`) · tạo schema + `db/migration/<module>` · tạo `<Module>ErrorCode` · `ArchitectureTest` + `ModularityTest` xanh.

**Thêm một use case:** có ID trong SRS + AC → spec trong `docs/api/openapi.yaml` (nếu có endpoint, API-first) → domain behaviour + test (viết trước) → port.in + command/result → service + test (fake port) → adapter + test tích hợp → `@Bean` trong config → contract test khớp spec.

**Review:** luật nằm trong domain? · domain/application có import framework không? · port có lộ JPA/HTTP không? · có import bên trong module khác không? · một transaction có sửa nhiều aggregate không (nếu có: lý do ở đâu)? · có thêm thứ SRS không đòi không?

## 12. Chống làm quá tay

| Đừng | Vì sao |
|---|---|
| Ép đủ hexagon lên module CRUD (`content`) | Không có luật thì không có gì để bảo vệ; controller → port.in → repository là đủ |
| Interface cho mọi class | Chỉ **port** cần interface; đó là ranh giới thật |
| Một mapper/assembler cho mọi chuyển đổi | `static from(…)` / `toCommand()` trên record là đủ |
| Tách Maven module cho từng tầng × từng context | 30+ module cho một người là gánh nặng; ArchUnit + Spring Modulith đã ép được ranh giới. Xem lại khi có nhiều team |
| Outbox ra message broker, CQRS store riêng, event sourcing ngay từ đầu | Chỉ thêm khi một yêu cầu đòi (xem ROADMAP) |
| Đổi thiết kế giữa lúc đang làm một tính năng | Ghi lại, làm xong, rồi đề xuất bằng ADR |
