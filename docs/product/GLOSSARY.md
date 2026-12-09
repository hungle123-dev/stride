# Glossary — Ngôn ngữ chung (Ubiquitous Language)

> Một thuật ngữ có **cùng một tên** trong lời nói, tài liệu, tên class, tên bảng, tên API. Đổi tên ở đây thì phải đổi ở code (bài [G3.09 §2](../../../LearningSE/Lessons/gd3-thiet-ke/09-ddd.md)).
> Một từ có thể mang nghĩa khác nhau ở các bounded context khác nhau: thuật ngữ được nhóm theo context, mỗi nhóm là một nghĩa.

## Catalog

| Code | Tiếng Việt | Định nghĩa | Ví dụ |
|---|---|---|---|
| `ProductModel` | Mẫu sản phẩm | Một thiết kế, chưa xét màu hay size. Là aggregate root của catalog | "Samba OG" |
| `Article` | Phối màu | Một phối màu của mẫu; có mã riêng, URL riêng, bộ ảnh riêng | `B75806` – Cloud White / Core Black |
| `SellableUnit` | Đơn vị bán | Article + size. Đây là thứ được tính tồn kho, bỏ vào giỏ và nằm trên dòng đơn | `B75806` size 8 UK |
| `Sku` | Mã hàng | Định danh của SellableUnit (value object) | `B75806-080` |
| `Size` | Kích cỡ | Nhãn size + hệ size (UK, EU, chữ) + thứ tự hiển thị | `8 UK`, `M` |
| `ProductLine` | Dòng sản phẩm | Nhóm thương hiệu con | Originals, Performance |
| `Category` | Danh mục | Nút trong cây điều hướng (tối đa 4 cấp) | Nam › Giày › Chạy bộ |
| `Collection` | Bộ sưu tập | Nhóm sản phẩm theo chiến dịch, gán thủ công | "Adizero" |
| `ProductStatus` | Trạng thái | `DRAFT` → `PUBLISHED` → `ARCHIVED` | — |
| `Badge` | Nhãn | Nhãn hiển thị trên thẻ sản phẩm | Best Seller, Mới |

## Pricing & Promotion

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `Money` | Tiền | Số nguyên VND, không âm (value object) |
| `ListPrice` | Giá niêm yết | Giá gốc, đã gồm VAT |
| `SalePrice` | Giá sale | Giá giảm, có `[startsAt, endsAt)`; luôn ≤ ListPrice |
| `EffectivePrice` | Giá áp dụng | Giá sale nếu đang hiệu lực tại thời điểm `t`, nếu không thì giá niêm yết |
| `PromotionExcluded` | Loại trừ khuyến mãi | Cờ trên Article: không được dùng voucher |
| `Voucher` | Mã giảm giá | Mã + luật (`DiscountRule`) + điều kiện (`Eligibility`) + giới hạn lượt dùng |
| `Redemption` | Lượt dùng | Một lần voucher được dùng cho một đơn |

## Inventory

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `StockItem` | Tồn kho | Tồn của một Sku: `onHand`, `reserved` |
| `onHand` | Tồn thực | Số hàng đang có trong kho |
| `reserved` | Đang giữ | Số hàng đã giữ cho các đơn chưa chốt |
| `available` | Có thể bán | `onHand − reserved` |
| `Reservation` | Lần giữ hàng | Giữ N đơn vị cho một đơn, có hạn; kết thúc bằng `commit` (chốt) hoặc `release` (nhả) |
| `StockMovement` | Biến động kho | Một bút toán thay đổi tồn kho (nhập, bán, điều chỉnh, trả) |

## Shopping

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `Cart` | Giỏ hàng | Ý định mua, **chưa phải cam kết**; không giữ hàng |
| `CartLine` | Dòng giỏ | Sku + số lượng |
| `Wishlist` | Danh sách yêu thích | Tập các Article (không có size) |
| `CartOwner` | Chủ giỏ | Hoặc khách vãng lai (`guestToken`), hoặc khách hàng (`customerId`) |

## Ordering

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `Order` | Đơn hàng | Cam kết mua; chứa snapshot giá, địa chỉ, khuyến mãi lúc đặt |
| `OrderNumber` | Mã đơn | Mã hiển thị cho khách: `ST-<YYMM>-<số thứ tự 6 chữ số>`, ví dụ `ST-2612-000123` (khác với id nội bộ UUID) |
| `OrderLine` | Dòng đơn | Một Sku × số lượng, có trạng thái riêng (hủy/trả từng phần) |
| `OrderStatus` | Trạng thái đơn | Xem máy trạng thái ở [DOMAIN-MODEL.md](../architecture/DOMAIN-MODEL.md) |
| `ShippingAddress` | Địa chỉ giao | Người nhận, SĐT, Tỉnh/Thành, Phường/Xã, chi tiết |
| `ReturnRequest` | Yêu cầu trả | Trả một hoặc nhiều dòng; vòng đời riêng |
| `ReturnWindow` | Thời hạn trả | 30 ngày tính từ lúc nhận gói hàng cuối cùng |
| `PlaceOrder` | Đặt hàng | Use case biến Cart thành Order |
| `PaymentOption` | Cách trả tiền (góc nhìn đơn hàng) | `COD` (trả khi nhận) hoặc `ONLINE` (trả trước qua cổng). Ordering chỉ cần biết hai giá trị này |
| `IdempotencyKey` | Khóa chống trùng | Khóa client gửi kèm lệnh đặt hàng/thanh toán; cùng khóa thì chỉ xử lý một lần |

## Payment / Shipping / Invoicing

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `Payment` | Giao dịch thanh toán | Một lần thu tiền cho đơn (COD hoặc online) |
| `PaymentMethod` | Phương thức (góc nhìn payment) | `COD`, `VNPAY` (thêm sau: `MOMO`…). Chỉ module payment biết danh sách này |
| `Ipn` | Thông báo thanh toán | Callback server-to-server từ cổng; là căn cứ để chốt thanh toán |
| `Refund` | Hoàn tiền | Trả tiền lại cho khách, tối đa bằng số đã thu |
| `Shipment` | Kiện hàng | Một vận đơn của đơn vị vận chuyển |
| `TrackingNumber` | Mã vận đơn | Mã do GHN cấp |
| `Invoice` | Hóa đơn điện tử | Hóa đơn GTGT, phát hành qua nhà cung cấp |

## Customer / Loyalty

| Code | Tiếng Việt | Định nghĩa |
|---|---|---|
| `Customer` | Khách hàng | Người có tài khoản |
| `Guest` | Khách vãng lai | Người mua không có tài khoản, định danh bằng email |
| `Consent` | Đồng ý | Bản ghi khách đồng ý một mục đích xử lý dữ liệu, kèm phiên bản chính sách |
| `Member` | Hội viên | Khách đã tham gia chương trình loyalty |
| `PointLedger` | Sổ điểm | Danh sách bút toán điểm; số dư = tổng |
| `Tier` | Hạng | H1–H4 theo ngưỡng 0 / 1.000 / 4.000 / 12.000 điểm |

## Từ cấm / dễ nhầm

| Đừng dùng | Dùng | Vì sao |
|---|---|---|
| "Product" để chỉ một size cụ thể | `SellableUnit` / `Sku` | Product là mẫu; tồn kho tính theo Sku |
| "Variant", "SizeOption" | `SellableUnit` (Article + size) | Một khái niệm chỉ có một tên; "variant" ở nơi khác có thể là màu hoặc màu + size, dễ nhầm với `Article` |
| "Bag" | `Cart` | Chọn một tên duy nhất |
| "Item" | `CartLine` / `OrderLine` / `Article` | "Item" mơ hồ |
| "Stock" khi ý là có thể bán | `available` | `onHand` ≠ `available` |
| "Discount" chung chung | `SalePrice` (giảm giá theo sản phẩm) / `Voucher` (giảm theo đơn) | Hai cơ chế khác nhau, luật khác nhau |
