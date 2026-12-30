# 03. Đặt hàng và mở bán giới hạn

Đây là phần khó nhất của cả cửa hàng: hai người tranh một đôi giày, một người bấm nút hai lần, giá đổi đúng lúc khách đang đọc. Ba chuyện đó đều phải ra kết quả đúng.

Mã nằm ở [modules/order/services/](../../apps/api/src/modules/order/services/).

| Endpoint | Việc | Service |
|---|---|---|
| `POST /checkout/quote` | Báo giá, không ghi gì | `checkout.service.ts` |
| `POST /orders` | Đặt cả giỏ (COD hoặc VNPay) | `order-placement.service.ts` |
| `POST /drops/:id/orders` | Mua ngay một đôi ở đợt mở bán | `drop-purchase.service.ts` |

## 1. Báo giá

Trình duyệt không tự tính tiền. Nó gửi "giao kiểu gì, mã nào" và nhận lại con số từ server.

```ts
export async function priceCheckout({ userId, input, now }: Checkout, db?: Db) {
  const rows = await findCartLines(userId, now, db)
  assertOrderable(rows)                       // giỏ rỗng, hàng ngừng bán, hàng chỉ bán theo đợt
  const lines = rows.map(toOrderLine)         // giá lấy từ database, không lấy từ request
  const totals = orderTotals(lines, { fees: SHIPPING_FEES, method: input.shippingMethod })
  const percent = input.promoCode ? await getPromoPercent(...) : 0
  const payable = discountedTotals(totals, percent)
  if (!fitsAmountColumns(payable)) throw new AppError('ORDER_TOTAL_LIMIT')
  return { lines, promoCode, percent, totals: payable }
}
```

Điểm đáng nhớ: **báo giá và đặt hàng gọi chung một hàm này**. Nhờ vậy con số khách thấy và con số ghi vào đơn không thể được tính theo hai cách khác nhau. Khi đặt hàng, hàm được gọi lại bên trong transaction (truyền `tx`), nên dùng giá và giỏ của đúng thời điểm đặt.

Báo giá không giữ hàng và không trừ lượt mã. Nó chỉ đọc.

## 2. Đặt hàng

### 2.1. Trình duyệt gửi gì

```http
POST /api/v1/orders
Idempotency-Key: 6f1c…            ← một mã ngẫu nhiên cho một lần bấm "Đặt hàng"

{
  "addressId": "…",
  "paymentMethod": "COD",
  "shippingMethod": "STANDARD",
  "expectedTotal": 2632000,       ← tổng tiền khách đang nhìn thấy
  "expectedLines": [ { "skuId": "…", "quantity": 1, "unitPrice": 2632000 } ]
}
```

Hai trường `expected…` không dùng để tính tiền. Chúng là lời khách nói "tôi đồng ý với đúng những thứ này". Server tính lại, lệch thì từ chối (`PRICE_CHANGED`, `VERSION_CONFLICT`).

### 2.2. Toàn cảnh

```mermaid
sequenceDiagram
    participant W as Web
    participant A as API
    participant DB as PostgreSQL
    W->>A: POST /orders (Idempotency-Key)
    A->>DB: BEGIN
    A->>DB: khoá dòng user
    A->>DB: key này đã có đơn chưa?
    alt đã có
        A->>DB: COMMIT
        A-->>W: 200, trả đơn cũ
    else chưa có
        A->>DB: đọc giỏ, tính giá, kiểm địa chỉ
        A->>DB: trừ kho từng SKU (UPDATE có điều kiện)
        A->>DB: giữ một lượt mã giảm giá
        A->>DB: ghi đơn, outbox, payment
        A->>DB: xoá dòng giỏ đã đặt
        A->>DB: COMMIT
        A-->>W: 201, đơn + link thanh toán
    end
```

### 2.3. Vỏ ngoài: chỉ một đơn cho một lần bấm

Mạng chập chờn, khách bấm lại. Không có gì bảo vệ thì sinh hai đơn. [place-once.service.ts](../../apps/api/src/modules/order/services/place-once.service.ts) giải quyết:

```ts
const { id, replayed } = await retryOnDuplicate(() =>
  withUserLock(request.userId, async (tx) => {
    const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
    if (existing === null) return { id: await create(tx), replayed: false }
    if (existing.requestHash !== requestHash) throw new AppError('IDEMPOTENCY_KEY_REUSED')
    return { id: existing.id, replayed: true }
  }),
)
```

Bốn điều ghép lại:

1. **Khoá user** (`SELECT … FOR NO KEY UPDATE` trên dòng `users`). Hai request của cùng một người chạy lần lượt. Người khác không phải chờ.
2. **Tra key trước mọi kiểm tra.** Sau lần đặt đầu, giỏ đã rỗng. Nếu kiểm giỏ trước thì lần gửi lại báo `CART_EMPTY` thay vì trả đơn đã tạo.
3. **`requestHash`**: dấu vân tay SHA-256 của nội dung. Cùng key nhưng nội dung khác là lỗi của phía gọi, không trả bừa đơn cũ.
4. **`UNIQUE` ở database** là chốt cuối. Lỗi unique làm PostgreSQL huỷ cả transaction, nên `retryOnDuplicate` chạy lại **từ đầu, ở bên ngoài** transaction (tối đa 3 lần). Trùng mã đơn thì lần sau sinh mã khác, trùng key thì lần sau rơi vào nhánh trả đơn cũ.

Lỗi nghiệp vụ (hết hàng, giá đổi) làm transaction rollback, nên key không bị "cháy": khách sửa rồi bấm lại được.

### 2.4. Lõi: mọi bước trong một transaction

```ts
const { lines, totals, promoCode, percent } = await priceCheckout(request, tx)
const address = await findOwnedAddress(userId, input.addressId, tx)   // của chính mình
if (input.paymentMethod === 'COD') await assertCodAllowed(userId, tx) // tối đa 5 đơn COD chờ
assertExpectedTotal(input.expectedTotal, totals.total)
if (!isSameCart(input.expectedLines, lines)) throw new AppError('VERSION_CONFLICT')
await takeStock(lines, tx)
if (promoCode !== null) await claimPromoCode(...)
const id = await saveOrder(...)
await deleteOrderedLines(...)
```

Hoặc tất cả xảy ra, hoặc không gì cả. Không có trạng thái "đã trừ kho nhưng chưa có đơn".

### 2.5. Chống bán lố

Cách sai, nhiều người viết đầu tiên:

```ts
const sku = await findSku(id)          // A đọc: còn 1. B đọc: còn 1
if (sku.stock >= qty) {                // cả hai đều qua
  await updateStock(id, sku.stock - qty) // cả hai cùng ghi 0, bán 2 đôi
}
```

Cách Stride làm: đưa điều kiện **vào trong câu UPDATE**.

```sql
UPDATE skus
SET stock = stock - 1, reserved = reserved + 1, version = version + 1, updated_at = now()
WHERE id = $1 AND stock >= 1
```

PostgreSQL khoá dòng khi cập nhật. Người thứ hai chờ, rồi kiểm lại điều kiện trên giá trị mới: không còn đủ nên cập nhật 0 dòng. Hàm trả `false`, service báo `OUT_OF_STOCK` kèm số còn lại của **mọi** dòng thiếu.

Hai cột:

- `stock`: số **bán được**.
- `reserved`: số đã đặt nhưng **chưa xuất kho**. Trên kệ = `stock + reserved`.

Đặt hàng chuyển một đôi từ `stock` sang `reserved`. Lúc giao cho vận chuyển mới trừ `reserved`.

**Vì sao trừ theo `sku_id` tăng dần?** Đơn 1 khoá A rồi chờ B, đơn 2 khoá B rồi chờ A: deadlock. Mọi đơn khoá cùng một thứ tự thì không thể vòng tròn. Thứ tự khoá chung của cả hệ thống là **đơn → SKU → mã giảm giá**.

`markStockChanges` ghi "vì đơn nào, ai làm" vào một biến của transaction, và một trigger trong database chép mọi thay đổi kho vào bảng `stock_movements`. Sổ kho không thể bị quên vì code không tự ghi nó.

### 2.6. Lưu đơn

```ts
const { id } = await insertOrder({ ...order, code: orderCode(now, randomBytes(6)) }, tx)
await markStockChanges({ reason: 'ORDER_PLACED', orderId: id }, tx)
await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
if (order.paymentMethod === 'ONLINE') await insertPayment({ orderId: id, amount: order.total }, tx)
```

- **Bản chụp (snapshot).** Đơn chép tên sản phẩm, màu, size, giá, địa chỉ. Sửa sản phẩm hay sổ địa chỉ về sau không đổi đơn cũ.
- **Outbox.** Không gửi email trong request. Chỉ ghi một dòng "cần gửi" cùng transaction với đơn. Worker chuyển nó đi sau. Đơn rollback thì email cũng không tồn tại. Xem [07-viec-nen-va-van-hanh.md](07-viec-nen-va-van-hanh.md).
- **Đọc chi tiết sau commit.** Phản hồi trả về được đọc khi đã nhả khoá, để người sau không phải chờ lâu hơn.

### 2.7. Khi không suôn sẻ

| Tình huống | Mã lỗi | Khách thấy |
|---|---|---|
| Giỏ rỗng | `CART_EMPTY` | Quay về giỏ |
| Có hàng ngừng bán | `ITEM_UNAVAILABLE` | Chỉ ra dòng cần bỏ |
| Có hàng chỉ bán theo đợt | `DROP_ONLY` | Bỏ ra rồi đặt |
| Không đủ hàng | `OUT_OF_STOCK` | Size nào còn bao nhiêu |
| Giá đổi | `PRICE_CHANGED` | Xem lại tổng tiền mới |
| Giỏ đổi ở tab khác | `VERSION_CONFLICT` | Kiểm tra lại giỏ |
| Quá 5 đơn COD chờ | `ORDER_PENDING_LIMIT` | Đợi xác nhận hoặc trả VNPay |
| Dò mã giảm giá | `429` | Thử lại sau |

Giới hạn dò mã: đếm **trước** khi tra, mã đúng thì trả lại lượt. Đếm sau khi tra thì người dò gửi song song sẽ lọt qua. Gửi lại đơn cũ không bị tính lượt.

## 3. Mở bán giới hạn (drop)

Vài chục đôi, rất đông người bấm trong cùng một giây. Luật: mỗi người một đôi, chỉ trả qua VNPay, giữ suất 15 phút.

Không có bảng "suất giữ" riêng. **Đơn chưa trả chính là suất giữ**: quá hạn thì job huỷ đơn và trả kho, dùng lại đúng cơ chế đã có.

```ts
return inTurn(async () => {                     // 1. xếp hàng trước khi chạm database
  if (đơn với key này chưa có) await guardAttempt(`drop:${userId}`, …)   // 2. chống bấm dồn
  await assertNotSoldOut(purchase)              // 3. đường tắt khi đã hết
  return placeOnce(purchase, requestHash, …)    // 4. cùng cơ chế như đặt thường
})
```

| Lớp | Chống cái gì |
|---|---|
| Hàng đợi `inTurn` | Chỉ cho số giao dịch bằng nửa pool database chạy cùng lúc, nửa còn lại dành cho người đang xem hàng. Người chờ chưa giữ kết nối nào. Quá 1.000 người chờ thì 503 |
| `guardAttempt` | Một người bấm liên tục |
| `assertNotSoldOut` | Phần lớn người đến sau khi hết. Trả lời bằng một câu đọc, không mở transaction |
| Khoá user + `countDropOrders` | Một người mở hai tab để mua hai đôi |
| `UPDATE … WHERE stock >= 1` | Vẫn là chốt chặn bán lố cuối cùng |

`inTurn` là giới hạn **dùng chung giữa mọi bản API**: mỗi chỗ là một phần tử trong sorted set của Redis, có hạn 30 giây để tiến trình chết không giữ chỗ mãi. Redis hỏng thì mỗi bản tự giữ phần `max / số bản`. Mã: [shared-limiter.ts](../../apps/api/src/shared/infra/shared-limiter.ts).

`assertNotSoldOut` chỉ là đường tắt, không phải luật. Nó đọc ngoài khoá nên có thể lỡ nhịp; người lọt qua vẫn bị câu `UPDATE` chặn.

## 4. Test chứng minh

| Điều phải đúng | Cách kiểm |
|---|---|
| 50 người tranh 10 đôi thì đúng 10 đơn | Integration test trên PostgreSQL thật, gửi song song |
| Bấm hai lần cùng key thì một đơn | Gửi hai request cùng lúc |
| Một dòng thiếu thì không dòng nào bị trừ | Đơn nhiều dòng, một dòng thiếu |
| Hai đơn chéo SKU không deadlock | Đặt song song theo thứ tự ngược nhau |

Tìm trong [apps/api/tests/integration/](../../apps/api/tests/integration/) theo mã yêu cầu `FR-ORD-…`, `FR-DROP-…`.

## Tự kiểm tra

1. Vì sao tra Idempotency-Key phải đứng trước kiểm tra giỏ rỗng?
2. Bỏ `AND stock >= qty` ra khỏi câu UPDATE, thay bằng `if` trong code, thì hỏng thế nào?
3. Bỏ sắp xếp theo `sku_id` thì test nào đỏ?
4. Vì sao đường tắt "hết suất" đọc ngoài khoá mà vẫn an toàn?
