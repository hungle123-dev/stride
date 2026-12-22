# ADR-0004: Lưu và tính tiền bằng số nguyên VND

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-22
- **Story:** CAT-02

## Bối cảnh

- Stride chỉ bán bằng VND. VND không có đơn vị lẻ khi dùng thực tế (không có "hào", "xu").
- Số thực dấu phẩy động (`number` của JavaScript là IEEE 754) sai với phép cộng thập phân: `0.1 + 0.2 !== 0.3`.
- Số tiền lớn nhất có thể gặp: 5 SKU × 20 dòng × 10.000.000₫ = 1 tỉ₫, nhỏ hơn nhiều so với `Number.MAX_SAFE_INTEGER` (≈ 9 × 10¹⁵).
- Có phép tính phần trăm: % giảm giá (chỉ để hiển thị).

## Các lựa chọn đã cân nhắc

1. **`int` (PostgreSQL `integer`), VND nguyên:** đơn giản, chính xác, JSON là số. Nhược điểm: không mở rộng cho tiền tệ có phần lẻ.
2. **`numeric(12,2)` + `Decimal` trong Prisma:** chính xác, hỗ trợ phần lẻ. Nhược điểm: Prisma trả về `Decimal`, phải chuyển đổi ở mọi nơi; JSON phải là chuỗi để không mất chính xác.
3. **Đơn vị nhỏ nhất + mã tiền tệ** (`amount` + `currency`, như Stripe): chuẩn cho nhiều tiền tệ. Nhược điểm: thừa khi chỉ có VND (bị loại vì YAGNI).

## Quyết định

- Database: cột tiền kiểu `integer` (đổi sang `bigint` nếu có số > 2,1 tỉ).
- Code: kiểu `Money` trong `models/money.ts` bọc một số nguyên; constructor từ chối số âm và số không nguyên; phép tính chỉ gồm `add`, `multiply(qty: integer)`, `compare`.
- **Phần trăm giảm giá** tính bằng số nguyên và **làm tròn xuống**: `Math.floor((price - salePrice) * 100 / price)`. Chỉ để hiển thị, không bao giờ dùng để tính tiền.
- API trả số nguyên (`3290000`); web định dạng bằng `Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`.

## Hệ quả

- (+) Không có lỗi làm tròn trong tổng tiền; test đơn giản.
- (−) Bán ra nước ngoài thì phải migration sang phương án 3.
- **Xem lại khi:** cần đa tiền tệ, hoặc có khuyến mãi theo % tính vào giá (cần quy tắc làm tròn được ghi thành luật nghiệp vụ).
