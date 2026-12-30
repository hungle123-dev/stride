# Thuật ngữ

Một khái niệm chỉ có **một tên**, dùng giống nhau trong tài liệu, code, database và giao diện (ngôn ngữ chung, bài G3.09). Cột "Trong code" là tên dùng trong TypeScript và Prisma.

| Thuật ngữ | Trong code | Nghĩa | Không gọi là |
|---|---|---|---|
| Sản phẩm | `Product` | Một mẫu hàng, ví dụ "Stride Pace Runner 2". Không có giá, không có tồn kho | Item, mặt hàng |
| Phối màu | `Colorway` | Một phiên bản màu của sản phẩm, có mã style, giá, ảnh riêng. Mỗi thẻ trên trang danh sách là một phối màu | Variant, màu |
| Mã style | `styleCode` | Mã duy nhất của phối màu, ví dụ `SR2-001`; nằm trong URL | SKU code |
| SKU | `Sku` | Một phối màu ở một size. **Đơn vị có tồn kho và đơn vị được mua** | Biến thể, size |
| Tồn kho | `stock` | Số cái còn bán được của một SKU. Luôn ≥ 0 | Số lượng (để tránh nhầm với số lượng trong giỏ) |
| Trạng thái kho | `stockStatus` | Thông tin trả cho khách: `IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK` | |
| Giá gốc | `price` | Giá niêm yết của phối màu | |
| Giá sale | `salePrice` | Giá giảm, luôn nhỏ hơn giá gốc. Có thể không có | Giá khuyến mãi |
| Giá bán | `effectivePrice` | Giá sale nếu có, ngược lại là giá gốc. Dùng để lọc, sắp xếp, tính tiền | |
| Danh mục | `Category` | Nút trong cây loại hàng: Giày › Chạy bộ | Loại |
| Môn thể thao | `Sport` | Tag gắn với sản phẩm, có thể có nhiều môn | Danh mục |
| Giới tính | `gender` | `MEN`, `WOMEN`, `KIDS`, `UNISEX` | |
| Giỏ hàng | `Cart` | Danh sách SKU khách định mua. **Không giữ hàng** | Bag |
| Dòng | `CartItem`, `OrderItem` | Một SKU kèm số lượng trong giỏ hoặc trong đơn | |
| Đơn hàng | `Order` | Cam kết mua, tạo ra khi đặt hàng thành công; tồn kho đã bị trừ | |
| Mã đơn | `order.code` | Mã cho người đọc: `STR-261222-7KQ2MX` | Order ID (đó là `id` nội bộ) |
| Bản chụp | snapshot | Bản sao tên, giá, địa chỉ tại lúc đặt, lưu trong đơn | |
| Tạm tính | `subtotal` | Tổng tiền các dòng, chưa có phí ship | |
| Phí giao hàng | `shippingFee` | | Phí ship |
| Tổng | `total` | Tạm tính + phí giao hàng | |
| Bán quá tồn kho | oversell | Tạo ra nhiều đơn hơn số hàng đang có. Không bao giờ được xảy ra | |
| Khoá idempotency | `idempotencyKey` | Mã client gửi kèm yêu cầu đặt hàng, để gửi lại nhiều lần vẫn chỉ tạo một đơn | |
| Nhân viên | `WAREHOUSE`, `SALES`, `ADMIN` | Người dùng làm việc ở trang quản trị; quyền theo vai trò | Admin, quản lý |
| Khách | `CUSTOMER` | Người mua hàng đã có tài khoản | User |
| Đợt ra mắt | drop | Mở bán một mẫu số lượng giới hạn vào giờ định trước | Flash sale |
