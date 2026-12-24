# ADR-0015: Token giao diện Stride Mono, font tự host

- **Trạng thái:** Thay thế bởi [ADR-0017](0017-he-component-studio.md)
- **Ngày:** 2026-12-24
- **Story:** UI-01

## Bối cảnh

Cuối M7, giao diện dùng màu mặc định của Tailwind viết thẳng trong từng file (`red-700`, `green-800`, `neutral-*`); `index.css` chỉ khai `--font-sans: 'Inter'` nhưng không tải Inter, nên trình duyệt dùng font hệ thống. Chủ dự án muốn làm lại giao diện theo phong cách cửa hàng đồ thể thao lớn: đen trắng, ảnh là chính, nút dạng viên thuốc, tiêu đề chữ hẹp viết hoa. Ràng buộc: CSP của Nginx chỉ cho `font-src 'self'` (ADR-0014); chữ tiếng Việt có dấu chồng; JS tải ngay đang ở 130,9 kB trên ngân sách 131 kB (NFR-07).

## Các lựa chọn đã cân nhắc

1. **Font từ Google Fonts:** không thêm gói npm. Nhưng phải mở CSP cho hai tên miền của Google, thêm một kết nối trước khi vẽ chữ trên 4G, và gửi IP của khách cho Google.
2. **Font tự host qua Fontsource (npm):** file woff2 đi cùng bản build, đúng CSP, cache một năm như mọi file có hash. Thêm hai gói npm; bản build chứa cả các subset không dùng (cyrillic, greek), nhưng trình duyệt chỉ tải subset theo `unicode-range`.
3. **Chỉ dùng font hệ thống:** nhẹ nhất, nhưng tiêu đề không có chữ hẹp và mỗi hệ điều hành một kiểu.

Về màu: thêm token mới cạnh thang mặc định, hay thay hẳn thang `neutral` bằng thang xám của cửa hàng. Thay hẳn thì mọi class `neutral-*` cũ tự đổi theo, và không còn hai thang xám gần giống nhau để chọn nhầm.

## Quyết định

Chọn 2: `@fontsource-variable/inter` (một file biến thiên cho mọi độ đậm) và `@fontsource/barlow-condensed` (chỉ độ đậm 800, cho tiêu đề quảng cáo). Token khai trong `@theme` của `apps/web/src/index.css`: thang `neutral` thay bằng thang xám của cửa hàng; thêm `ink`, `accent`, `danger`, `success`, `focus`, `shadow-float`, `font-display`. Cỡ ô nhập và nút đọc từ biến CSS, trang quản trị đặt `data-density="compact"` để dày hơn. Quy tắc dùng ở [10. Quy ước code](../10-quy-uoc-code.md) mục 3.6.

## Hệ quả

- (+) Đổi màu, đổi cỡ ở một chỗ; component không ghi mã màu.
- (+) Không đổi CSP, không gọi ra ngoài.
- (−) Font là thứ tải thêm trước khi chữ hiện đúng (Inter 58 kB: latin 48 kB, tiếng Việt 10 kB; Barlow Condensed 30 kB, chỉ tải ở trang có tiêu đề quảng cáo); `font-display: swap` nên chữ hiện ngay bằng font hệ thống rồi mới đổi.
- (−) Chữ có dấu như ă, đ, ơ, ư nằm cả trong gói "vietnamese" lẫn "latin-ext" của Fontsource. Dùng nguyên file CSS của Fontsource thì trang tiếng Việt nào cũng tải thêm Inter latin-ext 85 kB và Barlow latin-ext 15 kB; job `perf` đo LCP trang danh sách chậm từ 2,16 s lên 2,71 s, trang chi tiết từ 2,04 s lên 2,59 s. Vì vậy `apps/web/src/fonts.css` tự khai `@font-face`, chỉ gồm gói latin và vietnamese. Ký tự ngoài hai gói hiện bằng font hệ thống.
- Logo là SVG vẽ sẵn (`components/ui/logo.tsx`), không phải chữ Barlow Condensed: trang danh sách và chi tiết không phải tải font đó chỉ vì logo. Khi logo còn là chữ, job `perf` đo LCP trang chi tiết 2,63 s, vượt ngưỡng 2,5 s.
- **Xem lại khi:** job `perf` cho thấy CLS do đổi font vượt 0,1; khi đó thêm font dự phòng có `size-adjust` hoặc `preload` file Inter.
