# Domain Model — STRIDE

> Mô hình chiến thuật (tactical design) của từng bounded context: aggregate, bất biến, hành vi, sự kiện, mã lỗi.
> Thuật ngữ: [GLOSSARY](../product/GLOSSARY.md) · Cấu trúc code: [CODE-STRUCTURE](CODE-STRUCTURE.md) · Luật gốc: [SRS §4](../product/SRS.md).

## 0. Nguyên tắc thiết kế aggregate (Vernon, *Effective Aggregate Design*)

1. **Aggregate = ranh giới nhất quán**: chỉ gom vào một aggregate những thứ phải đúng **cùng lúc** trong một transaction.
2. **Aggregate nhỏ**: aggregate lớn nghĩa là nhiều người tranh cùng một khóa.
3. **Tham chiếu aggregate khác bằng ID**, không giữ đối tượng.
4. **Một transaction sửa một aggregate**; thay đổi lan sang aggregate khác thì đi qua sự kiện (nhất quán sau). Ngoại lệ có chủ đích: PlaceOrder ([ADR-0005](adr/0005-checkout-local-transaction.md)).

Áp dụng: vì sao `StockItem` **không** nằm trong `ProductModel`? Merchandiser sửa mô tả sản phẩm và 2.000 người đang mua cùng lúc sẽ tranh **cùng một version** → lỗi optimistic lock hàng loạt. Tồn kho có nhịp ghi khác hẳn, nên tách thành aggregate riêng, nằm ở context riêng.

---

## 1. Catalog

```mermaid
classDiagram
    class ProductModel {
      <<AggregateRoot>>
      ProductModelId id
      String name
      ProductLine line
      Gender gender
      ProductType type
      ProductStatus status
      publish(now)
      archive(now)
      addArticle(Article)
      changeListPrice(ArticleCode, Money)
      scheduleSale(ArticleCode, Sale)
    }
    class Article {
      <<Entity>>
      ArticleCode code
      ColorName color
      Money listPrice
      Sale? sale
      boolean promotionExcluded
      List~Image~ images
      List~SellableUnit~ sellableUnits
      effectivePrice(at) Money
    }
    class SellableUnit { <<ValueObject>> Sku sku; Size size }
    class Sale { <<ValueObject>> Money price; Instant startsAt; Instant endsAt; isActiveAt(t) }
    class Category { <<AggregateRoot>> CategoryId id; String slug; CategoryId? parent; int depth }
    ProductModel "1" *-- "1..*" Article
    Article "1" *-- "1..*" SellableUnit
    Article "1" *-- "0..1" Sale
    ProductModel ..> Category : categoryIds
```

| Bất biến | Nơi giữ |
|---|---|
| Chỉ `DRAFT` mới `publish` được; muốn publish phải có ≥ 1 Article có giá và ≥ 1 ảnh | `ProductModel.publish` |
| `Sale.price < Article.listPrice`; `startsAt < endsAt` | `Sale` constructor + `ProductModel.scheduleSale` |
| `ArticleCode` và `Sku` là duy nhất | Unique constraint trong DB + kiểm ở service (dùng port `SkuUniquenessChecker`) |
| Cây danh mục sâu tối đa 4 cấp; không có vòng; slug không trùng giữa các anh em (đường dẫn URL là duy nhất) | `CategoryTree` (dựng và kiểm cả cây khi admin ghi, M2). Menu đọc qua read model `CategoryTreeReadModel` (một SELECT phẳng, ghép cây trong bộ nhớ), không tải aggregate |

**Sự kiện:** `ProductPublished`, `ProductArchived`, `ArticlePriceChanged`, `SaleScheduled` → integration event dùng cho read model PLP, cache, (M8) search index.
**Mã lỗi:** `CATALOG_PRODUCT_NOT_FOUND`, `CATALOG_PRODUCT_NOT_PUBLISHABLE`, `CATALOG_INVALID_SALE_PRICE`, `CATALOG_DUPLICATE_SKU`.
**Read model:** `catalog.article_tile` (một dòng mỗi Article: giá áp dụng, số màu, size còn hàng, badge, rating) phục vụ PLP và lọc.

## 2. Inventory

```mermaid
classDiagram
    class StockItem {
      <<AggregateRoot>>
      Sku sku
      int onHand
      int reserved
      available() int
      receive(qty, reason)
      adjust(newOnHand, reason)
      reserve(qty)
      commit(qty)
      release(qty)
    }
    class Reservation {
      <<AggregateRoot>>
      ReservationId id
      OrderRef order
      List~ReservationLine~ lines
      ReservationStatus status
      commit()
      release()
    }
    class StockMovement { <<Entity>> Sku sku; int delta; MovementReason reason; Instant at; String actor }
```

| Bất biến | Ví dụ biên |
|---|---|
| `0 ≤ reserved ≤ onHand` (BR-19) | `onHand=5, reserved=5` → `reserve(1)` bị từ chối |
| `reserve(q)` chỉ khi `available ≥ q` | |
| `commit(q)`: `onHand -= q; reserved -= q` | Chỉ cho phép khi `reserved ≥ q` |
| `adjust` không làm `onHand < reserved` | Đang giữ 3 thì không thể chỉnh `onHand` về 2 |
| Mọi thay đổi sinh một `StockMovement` (BR-20) | |
| `Reservation`: `ACTIVE → COMMITTED → RELEASED` hoặc `ACTIVE → RELEASED` | Release hai lần = không làm gì (idempotent) |
| `release` của reservation `ACTIVE`: `reserved -= q`. Của reservation `COMMITTED` (đơn đã xác nhận rồi bị hủy trước khi giao): `onHand += q` | Ghi `StockMovement` lý do `ORDER_CANCELLED` |

**Khi nào `onHand` giảm:** khi đơn được **xác nhận**: COD ngay trong PlaceOrder, thanh toán online khi có IPN thành công. `onHand` vì vậy là "hàng trong kho chưa bán", không phải "hàng đang nằm trên kệ"; hàng đã bán chờ xuất kho không còn được tính. Đơn giản cho MVP một kho; tách "đã bán" và "đã xuất kho" khi có quản lý kho thật.
**Thời hạn giữ hàng** do `ordering` quản lý (BR-13, ARCHITECTURE §7.3); `inventory` không tự hủy reservation.
**Thực thi đồng thời:** luật nằm trong `StockItem` (test unit); adapter thực thi bằng UPDATE có điều kiện ([ADR-0004](adr/0004-inventory-atomic-conditional-update.md)).
**Sự kiện:** `StockReserved`, `StockReleased`, `StockCommitted`, `StockLow` (≤ 3), `StockReplenished` (từ 0 lên > 0, dùng cho WISH-06).
**API công khai:** `InventoryApi.reserve / commit / release / restock(returned lines) / availabilityOf(skus)`. Mọi hàm nhận `orderId` và idempotent theo nó.

## 3. Promotion

```mermaid
classDiagram
    class Voucher {
      <<AggregateRoot>>
      VoucherCode code
      DiscountRule rule
      Eligibility eligibility
      ValidityPeriod period
      UsageLimit limit
      int usedCount
      VoucherStatus status
      evaluate(lines, customerContext, now) DiscountResult
      redeem(orderRef, customer, now)
      revoke(orderRef)
    }
    class DiscountRule { <<ValueObject · sealed>> }
    class PercentOff { int percent; Money cap }
    class AmountOff { Money amount }
    class Eligibility { <<ValueObject>> Money minOrder; Set~CategoryId~ scope; boolean membersOnly; Tier? minTier }
    DiscountRule <|-- PercentOff
    DiscountRule <|-- AmountOff
    Voucher *-- DiscountRule
    Voucher *-- Eligibility
```

- `DiscountRule` là **sealed interface** + record: thêm loại giảm giá mới = thêm một record (**Strategy pattern**, bài [G3.05](../../../LearningSE/Lessons/gd3-thiet-ke/05-pattern-behavioral.md)); `switch` theo pattern matching được trình biên dịch kiểm đủ trường hợp.
- `evaluate` là **hàm thuần**: dòng có `promotionExcluded` bị loại khỏi cả phần được giảm lẫn phần dùng để kiểm điều kiện tối thiểu (BR-10); phân bổ giảm giá về từng dòng theo tỉ lệ, phần dư do làm tròn dồn vào dòng lớn nhất (BR-14). Bảng ví dụ US-02 E1–E6 chính là bảng test.
- `customerContext` (khách là ai, hạng gì) do **bên gọi truyền vào**; promotion không tự hỏi loyalty hay customer (giữ promotion là lá của đồ thị phụ thuộc, ARCHITECTURE §5.3).
- Lượt dùng theo khách: aggregate `Redemption(voucherCode, customerRef, orderRef)` + unique constraint `(voucher_code, customer_ref)` nếu giới hạn 1 lần/khách.

**Mã lỗi:** `PROMOTION_VOUCHER_NOT_FOUND`, `_EXPIRED`, `_MIN_ORDER_NOT_MET`, `_ALREADY_USED`, `_USAGE_LIMIT_REACHED`, `_NOT_ELIGIBLE`.

## 4. Shopping

| Aggregate | Thành phần | Bất biến |
|---|---|---|
| `Cart` | `CartId`, `CartOwner` (guest token hoặc customerRef), `List<CartLine(Sku, qty)>`, `voucherCode?`, `updatedAt` | `1 ≤ qty ≤ 5` mỗi Sku; tổng ≤ 20 (CART-10); `mergeFrom(guestCart)` cộng số lượng nhưng vẫn tôn trọng giới hạn (CART-08) |
| `Wishlist` | `owner`, `Set<ArticleCode>` | Không trùng; `mergeFrom` |

**Mã lỗi:** `SHOPPING_CART_QUANTITY_LIMIT_EXCEEDED`, `SHOPPING_OUT_OF_STOCK`, `SHOPPING_SKU_NOT_FOUND`.
`Cart` **không giữ giá**: giá luôn được tính lại khi xem (CART-09) qua `PricingPort`. `Cart` không giữ hàng.
**Xóa giỏ sau khi đặt:** `ordering` gọi `CartApi.clear(owner)` trong transaction đặt hàng (không dùng event, để tránh vòng phụ thuộc).

## 5. Ordering

```mermaid
classDiagram
    class Order {
      <<AggregateRoot>>
      OrderId id
      OrderNumber number
      CustomerRef customer
      ContactInfo contact
      ShippingAddress address
      PaymentOption option
      List~OrderLine~ lines
      Money shippingFee
      AppliedVoucher? voucher
      OrderStatus status
      Instant placedAt
      Instant? deliveredAt
      place(...)$ Order
      confirmPayment(now)
      startProcessing()
      markShipped(trackingNo)
      markDelivered(at)
      cancelByCustomer(requester, now)
      cancelLines(lineIds, reason)
      expire(now)
      total() Money
    }
    class OrderLine {
      <<Entity>>
      OrderLineId id
      Sku sku
      PriceSnapshot snapshot
      int qty
      Money allocatedDiscount
      LineStatus status
      paidAmount() Money
    }
    class PriceSnapshot { <<ValueObject>> String name; String color; String size; String imageUrl; Money unitPrice }
    class ReturnRequest {
      <<AggregateRoot>>
      ReturnRequestId id
      OrderId order
      List~ReturnLine~ lines
      ReturnReason reason
      ReturnStatus status
      approve(qaNote) 
      reject(qaNote)
    }
    Order "1" *-- "1..*" OrderLine
    OrderLine *-- PriceSnapshot
    ReturnRequest ..> Order : OrderId
```

### 5.1 Máy trạng thái của Order (BR-18)

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: place (online)
    [*] --> CONFIRMED: place (COD)
    PENDING_PAYMENT --> CONFIRMED: confirmPayment
    PENDING_PAYMENT --> CANCELLED: expire / paymentFailed / cancelByCustomer
    CONFIRMED --> PROCESSING: startProcessing
    CONFIRMED --> CANCELLED: cancelByCustomer / cancelBySystem
    PROCESSING --> SHIPPED: markShipped
    SHIPPED --> DELIVERED: markDelivered
    SHIPPED --> RETURNED_TO_SENDER: deliveryFailed
    DELIVERED --> COMPLETED: return window closed (30 ngày)
    CANCELLED --> [*]
    COMPLETED --> [*]
    RETURNED_TO_SENDER --> [*]
```

### 5.2 Máy trạng thái của ReturnRequest

```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> IN_TRANSIT: khách gửi hàng
    IN_TRANSIT --> RECEIVED
    RECEIVED --> APPROVED: QA ok
    RECEIVED --> REJECTED: QA không đạt (BR-07)
    APPROVED --> REFUNDED: RefundIssued
    REJECTED --> SENT_BACK
```

| Bất biến | Nơi giữ |
|---|---|
| Đơn có ≥ 1 dòng; COD ≤ 5.000.000₫ (BR-04); `option = COD` → `CONFIRMED`, `ONLINE` → `PENDING_PAYMENT` | `Order.place` |
| Snapshot giá bất biến sau khi đặt (BR-15) | `PriceSnapshot` là record; không có hàm sửa |
| `Σ allocatedDiscount = voucher discount`; `paidAmount ≥ 0` | `Order.place` (dùng `DiscountAllocation` của promotion qua port) |
| Chuyển trạng thái chỉ theo sơ đồ | `OrderStatus.transitionTo` |
| Trả hàng trong 30 ngày kể từ `deliveredAt` (BR-05); mỗi dòng có tối đa 1 yêu cầu đang mở | domain service `ReturnPolicy` (cần cả Order và các ReturnRequest hiện có) |
| Tiền hoàn ≤ số đã trả của dòng; tính lại voucher khi trả một phần (BR-17) | domain service `RefundCalculator` |

**Sự kiện:** `OrderPlaced`, `OrderConfirmed`, `OrderCancelled`, `OrderShipped`, `OrderDelivered`, `OrderCompleted`, `ReturnRequested`, `ReturnApproved`, `ReturnRejected`.
**Mã lỗi:** `ORDERING_ORDER_NOT_FOUND`, `_INVALID_TRANSITION`, `_EMPTY_ORDER`, `_COD_LIMIT_EXCEEDED`, `_OUT_OF_STOCK`, `_PRICE_CHANGED`, `_RETURN_WINDOW_EXPIRED`, `_RETURN_ALREADY_REQUESTED`, `_IDEMPOTENCY_KEY_REUSED`.

## 6. Payment

| Aggregate | Thành phần | Hành vi / bất biến |
|---|---|---|
| `Payment` | `PaymentId`, `OrderRef`, `PaymentMethod`, `Money amount`, `PaymentStatus`, `providerTxnRef`, `attempts` | COD: `AWAITING_COLLECTION → COLLECTED` (khi giao xong) hoặc `CANCELLED`. Online: `INITIATED → SUCCEEDED \| FAILED \| CANCELLED`. `succeed(providerRef, paidAmount)`: số tiền phải khớp, nếu không thì `PaymentAmountMismatch`; gọi lại khi đã `SUCCEEDED` = không làm gì (PAY-03). `succeed` khi đang `CANCELLED` → ghi nhận tiền và tạo `Refund` toàn phần (US-04 AC6) |
| `Refund` | `RefundId`, `PaymentId`, `Money amount`, `RefundStatus` (`REQUESTED → SENT → COMPLETED \| FAILED`), `bankAccount?` (mã hóa, chỉ với COD) | `Σ refunds ≤ số đã thu`; job gửi refund sang cổng, retry khi lỗi |

**API công khai (`PaymentApi`, gọi bởi ordering):** `initiate(orderId, amount, option, method) → RedirectInstruction`, `status(orderId)`, `cancel(orderId)`, `markCollected(orderId)`, `requestRefund(orderId, amount, reason)`.
**Port ra:** `PaymentGateway` với một adapter cho mỗi phương thức (`CodGateway`, `VnpayGateway`, sau này `MomoGateway`), chọn theo `PaymentMethod` qua một registry: `initiate(payment) → RedirectInstruction`, `verifyCallback(params) → VerifiedCallback`, `queryStatus(txnRef)`, `refund(...)`. **Không** dùng `sealed` cho port này: thêm MoMo chỉ là thêm một adapter + một giá trị `PaymentMethod`, không sửa application.
**Sự kiện:** `PaymentSucceeded`, `PaymentFailed`, `RefundCompleted`.

## 7. Customer

`Customer` (`CustomerId`, `Email`, `PhoneVN`, `PersonName`, `BirthDate?`, `AddressBook` ≤ 10 địa chỉ, đúng 1 mặc định, `Tier?` do loyalty ghi từ M6), `Consent` (purpose, granted/revoked, policyVersion, at). Thông tin đăng nhập (`Credential`) nằm ở `platform.security`, không thuộc domain. Hầu như CRUD → làm gọn.
**Value object đáng chú ý:** `PhoneVN` (chuẩn hóa `+84`), `VnAddress(provinceCode, wardCode, line)`, kiểm theo bộ dữ liệu hành chính có phiên bản ([ADR-0008](adr/0008-vietnam-address-two-level.md)).

## 8. Review · Content
- `Review` (`ReviewId`, `ArticleCode`, `CustomerRef`, `rating 1..5`, `FitFeedback`, `title`, `body`, `verifiedPurchase`, `ModerationStatus`). Mỗi khách 1 review cho mỗi Article. `verifiedPurchase` lấy từ `OrderingApi.hasReceived(customer, article)`.
- `content`: `HelpArticle`, `Banner`, `Store` → CRUD, không có hexagon đầy đủ.

## 9. Loyalty (M6)

| Aggregate | Thành phần | Bất biến |
|---|---|---|
| `Membership` | `MemberId`, `CustomerRef`, `Tier`, `joinedAt` | Hạng = f(số dư) theo ngưỡng (BR-09) |
| `PointLedger` | Danh sách `PointEntry(delta, reason, sourceRef, at)` | Số dư = Σ delta; **một `sourceRef` chỉ ghi một lần** (listener idempotent); 1 điểm / 10.000₫ (BR-08) |

**Nghe:** `OrderDeliveredIntegrationEvent` → cộng điểm; `ReturnApprovedIntegrationEvent` → trừ điểm. Sau mỗi bút toán tính lại hạng và ghi vào hồ sơ qua `CustomerApi.updateTier` (để ordering/shopping đọc được mà không phụ thuộc loyalty). Khách tham gia hội viên → gọi `PromotionApi.issueWelcomeVoucher` (BR-12).

## 10. Tương tác giữa các module

**Gọi đồng bộ do `ordering` điều phối** (trong transaction của use case, xem ARCHITECTURE §5.3):

| Khi | `ordering` gọi |
|---|---|
| Đặt đơn | `inventory.reserve` (+ `commit` nếu COD), `promotion.redeem`, `payment.initiate`, `shopping.clear` |
| Thanh toán thành công | `inventory.commit` |
| Hủy đơn / hết hạn | `inventory.release`, `promotion.revoke` (BR-16), `payment.cancel` hoặc `payment.requestRefund` nếu đã thu |
| Giao xong (COD) | `payment.markCollected` |
| Duyệt trả hàng | `payment.requestRefund`, `inventory.restock` |

**Integration event** (bất đồng bộ, qua outbox):

| Integration event | Phát bởi | Nghe bởi | Mốc |
|---|---|---|---|
| `ProductPublished`, `ArticlePriceChanged` | catalog | catalog (read model `article_tile`, cache) · (M8) search projection | M2 |
| `PaymentSucceeded` / `PaymentFailed` | payment | ordering · notification | M5 |
| `OrderPlaced`, `OrderCancelled`, `OrderShipped`, `RefundCompleted` | ordering / payment | notification | M5 |
| `OrderDelivered` | ordering | notification (M5) · loyalty (M6) · invoicing (P1) | M5 / M6 |
| `ReturnApproved` | ordering | notification (M5) · loyalty (M6) | M5 / M6 |
| `StockReplenished` | inventory | notification (báo có hàng, WISH-06) | P2 |

## 11. Schema dữ liệu (tổng quan)

| Schema | Bảng chính |
|---|---|
| `catalog` | `product_model`, `article`, `sellable_unit`, `article_image`, `category`, `product_category`, `article_tile` (read model) |
| `inventory` | `stock_item`, `reservation`, `reservation_line`, `stock_movement` |
| `promotion` | `voucher`, `redemption` |
| `shopping` | `cart`, `cart_line`, `wishlist`, `wishlist_item` |
| `ordering` | `customer_order` (tránh từ khóa SQL `order`), `order_line`, `return_request`, `return_line`, `idempotency_key` |
| `payment` | `payment`, `refund`, `provider_callback` (lưu bản gốc để đối soát) |
| `customer` | `customer`, `address`, `consent`, `admin_unit` (ADR-0008) |
| `review` · `content` | `review`, `review_vote` · `help_article`, `banner`, `store` |
| `notification` (M5) · `loyalty` (M6) | `sent_message` · `membership`, `point_entry` |
| `platform` | `event_publication` (Spring Modulith outbox), `shedlock` (M8, khi có nhiều instance) |

Không có khóa ngoại **giữa các schema**: tham chiếu chéo module chỉ là ID (aggregate tham chiếu bằng ID), giữ cho các module có thể tách sau này.
