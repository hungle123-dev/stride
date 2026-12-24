# ADR-0018: Chuyển động bằng CSS cho hộp thoại, ngăn kéo và phản hồi thao tác

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-24
- **Story:** DOC (đợt Studio)
- **Thay thế:** [ADR-0010](0010-khong-dung-thu-vien-hieu-ung.md)

## Bối cảnh

ADR-0010 giới hạn chuyển động trang khách ở `transition` khi rê chuột, focus và cuộn băng chuyền. Bản mock Studio có thêm ngăn kéo trượt, hộp thoại và thông báo hiện dần, khung chờ, ảnh phóng nhẹ, nút tim nảy. NFR-11 vẫn yêu cầu không có chuyển động trang trí khi người dùng bật `prefers-reduced-motion`, và không có nội dung tự chạy.

## Các lựa chọn đã cân nhắc

1. **Thư viện hiệu ứng (Motion):** làm được mọi thứ, nhưng thêm JS vào gói tải ngay.
2. **CSS (`transition`, `@keyframes`, `@starting-style`):** không thêm JS, tắt được bằng một biến thể. Trình duyệt cũ không có `@starting-style` thì hiện ngay, không lỗi.

## Quyết định

Chọn 2. Được dùng: hiện dần và trượt cho ngăn kéo, hộp thoại, thông báo, menu; khung chờ; phóng ảnh và nảy nút tim để báo đã nhận thao tác. Thời lượng 160 ms hoặc 260 ms, `cubic-bezier(.22,.78,.21,1)`, khai một lần trong `index.css`. Luôn đặt trong `motion-safe:`. Không tự chạy, không tự chuyển, không thêm thư viện vào `apps/web`.

## Hệ quả

- (+) Giao diện phản hồi rõ hơn, không tốn JS.
- (+) NFR-11 giữ nguyên.
- (−) Chuyển động lúc đóng phải viết thêm, và một số trình duyệt bỏ qua.
- **Xem lại khi:** cần chuyển cảnh giữa các trang; khi đó thử View Transitions API trước khi thêm thư viện.
