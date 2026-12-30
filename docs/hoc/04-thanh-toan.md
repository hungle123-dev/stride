# 04. Thanh toán qua VNPay

Trả tiền là chỗ ta không kiểm soát được: khách rời trang của mình sang trang của VNPay, rồi kết quả quay về bằng một đường khác, có thể trễ, lặp lại, hay mất hẳn.

Mã: [modules/payment/](../../apps/api/src/modules/payment/) (giao thức VNPay) và [modules/order/services/payment*.ts](../../apps/api/src/modules/order/services/) (luật của cửa hàng).

## 1. Ba đường đi của thông tin

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant A as API
    participant V as VNPay
    B->>A: đặt hàng ONLINE
    A-->>B: đơn + paymentUrl đã ký
    B->>V: mở trang thanh toán, nhập thẻ
    V->>A: IPN (máy chủ gọi máy chủ): kết quả
    A-->>V: {"RspCode":"00"}
    V-->>B: chuyển về trang đơn hàng
    A->>V: querydr: tự hỏi khi chờ lâu
```

| Đường | Ai gọi ai | Có đổi trạng thái không |
|---|---|---|
| **IPN** | Máy chủ VNPay gọi API | Có, nếu chữ ký đúng |
| **Trang quay về** | Trình duyệt của khách | Không. Khách sửa được URL này |
| **querydr** | API hỏi VNPay | Có, nếu phản hồi có chữ ký đúng |

> **Hạn chế đang có:** máy chủ thật không kết nối được tới máy chủ sandbox của VNPay, nên `querydr` không chạy được trên trang thật. Trên đó chỉ có IPN. Chi tiết ở [09-loi-da-gap.md](09-loi-da-gap.md).

## 2. Một đơn, nhiều giao dịch

`orders` có `payment_status` (`UNPAID`, `PAID`). `payments` có một dòng cho **mỗi lần thử trả**:

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> SUCCEEDED
    PENDING --> FAILED
    PENDING --> EXPIRED: đơn quá hạn, hay mở giao dịch mới
    EXPIRED --> SUCCEEDED: tiền về trễ
```

Database chặn: mỗi đơn **tối đa một** giao dịch `PENDING` (index unique một phần `payments_one_pending_per_order`).

## 3. Dựng link thanh toán

Cửa hàng không gọi API nào để "tạo giao dịch bên VNPay". Link chỉ là một URL có chữ ký:

```ts
const query = vnpayQuery({ vnp_Amount: String(amount * 100), vnp_TxnRef: …, vnp_ReturnUrl: …, … })
return `${paymentUrl}?${query}&vnp_SecureHash=${hmacSha512(query, hashSecret)}`
```

- `hashSecret` chỉ có server và VNPay biết. Khách sửa số tiền trên URL thì chữ ký không còn khớp.
- `vnp_TxnRef` là id của dòng `payments`, bỏ dấu gạch.
- `vnp_ExpireDate` = lúc **đặt đơn** + 15 phút, không phải lúc mở giao dịch. Trả lại lần hai không được kéo dài hạn giữ hàng.

## 4. Nhận IPN

[payment.controller.ts](../../apps/api/src/modules/order/http/payment.controller.ts) và `answerVnpayIpn` làm lần lượt:

| Bước | Sai thì trả |
|---|---|
| Ký lại mọi tham số, so với `vnp_SecureHash` | `97` |
| Đổi `vnp_TxnRef` về id giao dịch | `01` |
| Đủ `vnp_ResponseCode`, `vnp_TransactionStatus` | `99` |
| Ghi nhận (`settlePayment`) | `00`, `01`, `02`, `04` |
| Lỗi bất ngờ của mình | `99`, để VNPay gọi lại |

Chữ ký so bằng `timingSafeEqual`, để không ai dò được chữ ký đúng qua thời gian phản hồi.

VNPay chỉ đọc body, nên endpoint này luôn trả HTTP 200 kèm `RspCode`, kể cả khi từ chối.

### 4.1. Ghi nhận: một hàm cho cả IPN lẫn đối soát

```ts
await lockOrderById(orderId, tx)                       // 1. khoá đơn trước
const payment = await lockPaymentForSettlement(id, tx) // 2. rồi khoá giao dịch
if (result.amount !== payment.amount) return 'amount_mismatch'
if (outcome === 'SUSPECT') { đánh dấu nghi ngờ; return 'recorded' }
if (!canSettle(payment.status, outcome)) return 'already_settled'
await updatePaymentSettled(...)
if (outcome === 'SUCCEEDED') await expirePendingPayments(orderId, tx)
if (outcome === 'SUCCEEDED' && (await updateOrderPaid(orderId, tx)))
  await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', … }, tx)
```

Vì sao đúng khi mọi thứ lộn xộn:

- **IPN tới hai lần cùng lúc.** Lần sau đứng chờ khoá, đọc được trạng thái đã đổi, `canSettle` trả `false`, trả `02`. Không có email thứ hai.
- **IPN "thất bại" tới sau "thành công".** `canSettle` không cho đi từ `SUCCEEDED` sang đâu cả.
- **Đơn đã bị huỷ mà tiền mới về.** Vẫn ghi đã trả, để nhân viên thấy và hoàn tiền. Bỏ qua thì tiền mất dấu.
- **Mã `07`** (đã trừ tiền nhưng bị nghi gian lận). Không ghi thất bại. Đánh dấu `suspect_at`, giữ nguyên trạng thái, khách không được trả thêm lần nữa.

`canSettle` chỉ có một dòng, nhưng nó là máy trạng thái của tiền:

```ts
return from === 'PENDING' || (from === 'EXPIRED' && outcome === 'SUCCEEDED')
```

## 5. Trả lại

Lần trước thất bại, khách bấm "Thanh toán lại". [payment-retry.service.ts](../../apps/api/src/modules/order/services/payment-retry.service.ts):

1. Giới hạn số lần bấm của một khách.
2. Khoá đơn, đọc lại (IPN hay job quá hạn có thể vừa đổi).
3. Chỉ cho khi đơn `ONLINE`, chưa trả, còn `PENDING` và còn hạn.
4. Có giao dịch bị nghi ngờ thì từ chối: trả nữa là trả hai lần.
5. Giao dịch cũ thành `EXPIRED`, mở giao dịch mới.

Vẫn còn một khe: khách trả ở tab cũ sau khi đã mở giao dịch mới. Khi đó cả hai giao dịch `SUCCEEDED`. Trang quản trị liệt kê các đơn "bị thu hai lần" để nhân viên hoàn (`findDoubleChargedOrderIds`).

## 6. Quá hạn thì huỷ

Worker chạy mỗi phút ([payment-expiry.service.ts](../../apps/api/src/modules/order/services/payment-expiry.service.ts)):

```ts
const ids = await findOverdueOnlineOrderIds(new Date(now - PAYMENT_TTL_MS), 500)
await forEachIsolated(ids, (id) => runInTransaction((tx) => expireOrder(tx, id, now)))
```

- **Mỗi đơn một transaction.** Một đơn lỗi không kéo đổ cả lô.
- **Khoá đơn rồi mới xét lại.** Nếu IPN đang ghi tiền thì job chờ, rồi thấy đơn đã trả và bỏ qua.
- Huỷ đi qua đúng máy trạng thái như khi khách tự huỷ: trả kho, ghi lịch sử, xếp email.

## 7. Đối soát: khi IPN không tới

Mỗi phút, worker hỏi VNPay về:

- giao dịch `PENDING` đã quá 5 phút;
- giao dịch `EXPIRED` trong 24 giờ, hỏi thưa dần:

| Tuổi giao dịch | Hỏi lại mỗi |
|---|---|
| dưới 30 phút | 5 phút |
| dưới 2 giờ | 15 phút |
| dưới 24 giờ | 1 giờ |

Ba kỹ thuật đáng học ở [payment-reconciliation.service.ts](../../apps/api/src/modules/order/services/payment-reconciliation.service.ts):

**Giành việc bằng UPDATE có điều kiện.** Hai worker không hỏi trùng một giao dịch:

```ts
updateMany({ where: { id, lastCheckedAt ≤ notSince }, data: { lastCheckedAt: now } })
return count === 1
```

**Ghi lượt trước khi hỏi, lâu chưa hỏi đi trước.** Giao dịch luôn lỗi không thể chiếm hết 50 chỗ của mỗi lượt.

**Ngắt mạch (circuit breaker).** 5 lần gọi hỏng liên tiếp thì nghỉ 5 phút. Khỏi phải chờ hết 10 giây hạn cho từng giao dịch khi VNPay đang chết.

```mermaid
stateDiagram-v2
    Đóng --> Mở: hỏng 5 lần liên tiếp
    Mở --> Thử: hết 5 phút
    Thử --> Đóng: gọi được
    Thử --> Mở: vẫn hỏng
```

Trạng thái ngắt mạch nằm trong bộ nhớ của worker. Chỉ worker gọi `querydr`, và worker chỉ có một bản, nên không cần đưa vào Redis.

## 8. Cổng nằm sau một interface

Luật của cửa hàng chỉ biết `PaymentGateway` (`checkoutUrl`, `lookup`). Mọi chữ `vnp_…` nằm trong module `payment`. Đổi cổng là viết thêm một bản cài đặt, không sửa luật đơn hàng. Test truyền cổng giả vào, không gọi ra ngoài (ADR-0024).

## Tự kiểm tra

1. Vì sao trang quay về không được đổi trạng thái đơn?
2. Bỏ `lockPaymentForSettlement`, hai IPN cùng lúc thì sinh ra lỗi gì?
3. Vì sao luôn khoá đơn trước, giao dịch sau?
4. Giao dịch đã `EXPIRED` mà VNPay báo thành công, ta làm gì và vì sao?
