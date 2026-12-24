# ADR-0010: Không dùng thư viện hiệu ứng ở trang khách

- **Trạng thái:** Thay thế bởi [ADR-0018](0018-chuyen-dong-css.md)
- **Ngày:** 2026-12-23
- **Story:** Backlog M4.5

## Bối cảnh

[ADR-0001](0001-technology-stack.md) dự định dùng thư viện Motion cho trang chủ có hiệu ứng ở M4.5. Cuối M4, mọi trang khách nằm chung một chunk JS 127,7 kB gzip, nên mọi thư viện mà trang chủ import đều làm nặng các trang khác. NFR-07 đòi LCP ≤ 2,5 s ở chế độ 4G giả lập. Khi duyệt backlog M4.5, mục tiêu trang chủ đổi thành bố cục quen thuộc của các cửa hàng đồ thể thao (banner, băng chuyền sản phẩm, ô danh mục), không có hiệu ứng trang trí.

## Các lựa chọn đã cân nhắc

1. **Motion, tải riêng cho trang chủ:** làm được hiệu ứng phức tạp. Nhưng phải tách chunk và tải lười, và sẽ thành thừa khi không còn hiệu ứng trang trí.
2. **Chỉ CSS (Tailwind `transition`, `scroll-snap`, biến thể `motion-safe`):** 0 byte JS thêm, trình duyệt tự tắt theo `prefers-reduced-motion`. Không làm được chuyển động theo cuộn hay theo vật lý.

## Quyết định

Chọn 2. Chuyển động trên trang khách chỉ gồm `transition` ngắn khi rê chuột, focus và cuộn băng chuyền; luôn đặt trong `motion-safe:`. Không thêm thư viện hiệu ứng vào `apps/web`.

## Hệ quả

- (+) Bundle không lớn thêm; NFR-11 đạt gần như mặc định.
- (+) Ít code, ít test hơn cho một mốc chủ yếu về giao diện.
- (−) Trang chủ ít ấn tượng hơn bản có hiệu ứng.
- **Xem lại khi:** cần chuyển cảnh giữa các trang hoặc hiệu ứng theo cuộn; khi đó thử View Transitions API và CSS scroll-driven animations trước khi thêm thư viện.
