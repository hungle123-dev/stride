# ADR-0003: Mô hình sản phẩm ba tầng: Product → Colorway → Sku

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-22
- **Story:** INF-04

## Bối cảnh

- Hàng thể thao có biến thể theo **màu** và **size**. Một mẫu giày thường có 3–6 phối màu × 10–15 size.
- Trên Nike VN (khảo sát ngày 2026-12-22): mỗi phối màu có **mã style, URL, bộ ảnh và giá riêng**; trang danh sách hiển thị mỗi phối màu là một thẻ; trong một phối màu, size chỉ khác nhau ở tồn kho.
- Bộ lọc cần: màu (theo phối màu), size còn hàng (theo SKU), giá (theo phối màu).
- Quần áo có size chữ (`S`, `M`), phụ kiện có `ONE_SIZE`.

## Các lựa chọn đã cân nhắc

1. **Hai tầng Product → Variant (màu + size gộp chung):** đơn giản. Nhược điểm: ảnh và giá lặp lại ở mọi size; trang danh sách phải `GROUP BY` màu mỗi lần truy vấn.
2. **Ba tầng Product → Colorway → Sku:** khớp với cách khách nhìn sản phẩm và với dữ liệu thực tế. Nhược điểm: thêm một bảng và một lần join.
3. **Thuộc tính tổng quát (EAV, option/option value như Shopify):** linh hoạt cho mọi loại hàng. Nhược điểm: truy vấn và ràng buộc phức tạp; Stride chỉ bán đồ thể thao, với đúng hai chiều biến thể.

## Quyết định

Chọn **phương án 2**:
- `Product`: tên, mô tả, giới tính, danh mục, môn. **Không có giá.**
- `Colorway`: mã style (duy nhất), tên màu, `colors[]` để lọc, `price`, `salePrice`, ảnh, `releasedAt`.
- `Sku`: `size` (chuỗi) + `sizeOrder` (số, để sắp xếp), `stock`, `version`. Duy nhất theo `(colorwayId, size)`.
- Giỏ và đơn tham chiếu tới **Sku**. Trang danh sách trả về **Colorway**.

## Hệ quả

- (+) Ảnh và giá không bị lặp; lọc màu và lọc giá không cần join tới SKU.
- (+) URL ổn định theo mã style: `/p/{slug}/{styleCode}`.
- (−) Lọc theo "size còn hàng" phải dùng `EXISTS` sang `skus`; cần partial index `(size, colorway_id) WHERE stock > 0`.
- (−) Không có giá riêng theo size (ví dụ size lớn đắt hơn). Chấp nhận vì đồ thể thao hiếm khi làm vậy.
- **Xem lại khi:** cần giá theo size, hoặc bán thêm loại hàng có trên 2 chiều biến thể.
