# 05. Sau khi mua: xử lý đơn, huỷ, hoàn tiền, trả hàng, đánh giá

Đơn đã đặt xong. Từ đây nhiều người cùng đụng vào một đơn: khách, nhân viên, và các việc chạy nền.

Mã: [modules/order/](../../apps/api/src/modules/order/), [modules/review/](../../apps/api/src/modules/review/).

## 1. Máy trạng thái đơn hàng

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED: nhân viên
    PENDING --> CANCELLED: khách, nhân viên, hệ thống
    CONFIRMED --> SHIPPING: nhân viên
    CONFIRMED --> CANCELLED: nhân viên
    SHIPPING --> DELIVERED: nhân viên
    SHIPPING --> CANCELLED: nhân viên
```

Cả bảng này là một hằng số trong [order-status.ts](../../apps/api/src/modules/order/models/order-status.ts). Cặp nào không có trong bảng thì không chuyển được. Web không chép lại bảng: server trả sẵn danh sách trạng thái chuyển tới được để hiện nút.

## 2. Một đường đổi trạng thái duy nhất

Khách huỷ, nhân viên chuyển, job huỷ đơn quá hạn: cả ba gọi chung `applyTransition`. Trong một transaction, khi đã khoá đơn:

| Việc | Khi nào |
|---|---|
| Đổi `status`, ghi `order_status_history` | Luôn luôn |
| Bớt `reserved` | Rời `PENDING`/`CONFIRMED` bằng xuất kho hoặc huỷ |
| Cộng lại `stock` | Huỷ, trừ khi hàng mất hay hỏng trên đường |
| Trả lượt mã giảm giá | Huỷ |
| Giao dịch đang chờ thành `EXPIRED` | Huỷ |
| Đánh dấu đã trả tiền | `DELIVERED` (đơn COD thu tiền khi giao) |
| Ghi outbox để gửi email | Luôn luôn |

Lợi của một đường: thêm một luật (ví dụ sổ kho) chỉ sửa một chỗ, không có luồng nào bị quên.

## 3. Hai người cùng bấm

**Khách huỷ đúng lúc nhân viên xác nhận.** Cả hai khoá dòng đơn (`FOR NO KEY UPDATE`) rồi mới đọc trạng thái. Người đến sau đọc trạng thái mới và bị từ chối. Kho chỉ được trả một lần.

**Hai nhân viên mở cùng một đơn.** Khoá thôi chưa đủ: người thứ hai đang nhìn màn hình cũ. Mỗi đơn có `version`; trình duyệt gửi số nó đang thấy, lệch thì `409 VERSION_CONFLICT`.

```ts
const order = await lockOrder({ code }, tx)
if (order.version !== version) throw versionConflict(order)
```

- Khoá (bi quan) giải quyết "hai transaction chạy cùng lúc".
- `version` (lạc quan) giải quyết "người dùng quyết định dựa trên dữ liệu cũ".

Hai thứ trả lời hai câu hỏi khác nhau nên dùng cả hai.

### Ràng buộc thêm khi nhân viên chuyển

- Đơn online chưa trả thì không xác nhận được (`ORDER_NOT_PAID`).
- Huỷ đơn đã xác nhận phải ghi lý do.
- Giao cho vận chuyển phải có mã vận đơn; hãng vận chuyển cho ra link tra cứu.
- Giao thất bại: nhân viên chọn có nhập lại kho không. Chọn không thì ghi nhật ký `order.write_off`, vì hàng ra khỏi sổ mà không bán.

## 4. Hoàn tiền

Stride **không gọi API hoàn tiền của VNPay**. Nhân viên hoàn tay ở cổng rồi ghi nhận vào hệ thống.

Mọi lần hoàn, dù từ huỷ đơn hay trả hàng, đi qua một hàm ([refund.service.ts](../../apps/api/src/modules/order/services/refund.service.ts)):

```ts
const { total, charged, refunded } = await findRefundBalance(orderId, tx)
if (refunded + amount > (charged || total)) throw new AppError('REFUND_NOT_ALLOWED')
await insertRefund(refund, tx)
```

Gọi khi đang giữ khoá đơn, nên hai nhân viên bấm cùng lúc không hoàn được hai lần. Đơn COD không có giao dịch thì "đã thu" là tổng đơn.

Giao dịch nào đang chờ hoàn:

```ts
const held = charges.filter((c) => c.refundedAt === null)
const owed = status === 'CANCELLED' || held.length > 1   // đơn huỷ, hoặc bị thu hai lần
```

## 5. Trả hàng

```mermaid
stateDiagram-v2
    [*] --> REQUESTED: khách, trong 30 ngày từ lúc giao
    REQUESTED --> APPROVED
    REQUESTED --> REJECTED
    APPROVED --> RECEIVED: nhận được hàng, nhập lại kho hoặc không
    APPROVED --> REJECTED: hàng gửi về không đúng
    RECEIVED --> REFUNDED: chỉ quản trị
```

**Yêu cầu.** Khoá đơn rồi mới tính số còn trả được: số đã mua trừ số nằm trong các yêu cầu chưa bị từ chối. Hai yêu cầu gửi cùng lúc không trả được quá số đã mua. Đơn COD phải kèm tài khoản ngân hàng; chỉ người có quyền hoàn tiền mới nhìn thấy số tài khoản.

**Số tiền hoàn** ([return.ts](../../apps/api/src/modules/order/models/return.ts)): giá món trả, trừ phần giảm giá chia theo tỷ lệ, không hoàn phí giao.

```ts
return value - Math.ceil((order.discount * value) / order.subtotal)
```

Phần trừ làm tròn **lên**. Trả lẻ nhiều lần cộng lại không bao giờ vượt số khách đã trả cho hàng.

**Chuyển trạng thái** dùng UPDATE có điều kiện trên trạng thái cũ, nên hai lần bấm "đã nhận hàng" chỉ một lần thắng: hàng không nhập kho hai lần.

## 6. Mã giảm giá có giới hạn lượt

Hai giới hạn, hai cách chặn:

| Giới hạn | Cách chặn |
|---|---|
| Tổng lượt của mã (`max_uses`) | `UPDATE … SET used_count = used_count + 1 WHERE used_count < max_uses` |
| Lượt mỗi khách (`per_user_limit`) | Đếm đơn chưa huỷ của khách, khi đang giữ khoá user |

Không giành được lượt thì đọc lại mã để báo đúng lý do. Đơn huỷ thì trả lượt. Mã đã tắt báo "không tồn tại", để không ai dò được mã nào từng có.

## 7. Đánh giá

Luật: chỉ người **đã được giao** sản phẩm mới đánh giá được, mỗi người một đánh giá cho mỗi sản phẩm. Nhân viên có thể ẩn đánh giá vi phạm; đã ẩn thì khách xoá rồi viết lại cũng không làm nó hiện ra.

Điểm trung bình được lưu sẵn trên sản phẩm để trang danh sách không phải tính lại mỗi lần.

## Tự kiểm tra

1. Khoá dòng đơn và cột `version` khác nhau ở điểm nào?
2. Vì sao `releaseReservedStock` và `returnStock` đều sắp theo `sku_id`?
3. Đơn 3 món giá 100.000, giảm 10.000. Trả từng món thì mỗi lần hoàn bao nhiêu, tổng bao nhiêu?
4. Vì sao hoàn tiền chỉ có một hàm ghi?
