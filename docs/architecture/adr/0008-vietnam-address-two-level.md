# ADR-0008: Địa chỉ hành chính 2 cấp, dữ liệu có phiên bản

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: CHK-02, BA-REVIEW F11

## Bối cảnh
Từ 01/07/2025 Việt Nam chuyển sang chính quyền địa phương 2 cấp: 34 tỉnh/thành → phường/xã/đặc khu; bỏ cấp huyện. Danh mục có thể còn thay đổi. Đơn vị vận chuyển (GHN) có bộ mã riêng.

## Quyết định
- Value object `VnAddress(provinceCode, wardCode, line)`; không có trường quận/huyện.
- Danh mục hành chính là dữ liệu tham chiếu có phiên bản (`customer.admin_unit`, cột `effective_from`), nạp bằng migration.
- Đơn hàng lưu **snapshot tên** tỉnh/phường tại thời điểm đặt (không phụ thuộc danh mục về sau).
- Ánh xạ mã nội bộ ↔ mã GHN nằm trong `GhnShippingAdapter` (anti-corruption layer).

## Hệ quả
(+) Đúng pháp lý hiện hành; đơn cũ không bị hỏng khi danh mục đổi. (−) Phải duy trì bảng ánh xạ với GHN.
