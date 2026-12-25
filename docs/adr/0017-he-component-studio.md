# ADR-0017: Một hệ component theo bản mock Studio

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-24
- **Story:** DOC (đợt Studio)
- **Thay thế:** [ADR-0015](0015-giao-dien-stride-mono.md), và phần `components/ui/` của [ADR-0016](0016-frontend-theo-bulletproof-react.md)

## Bối cảnh

- `components/ui/` chỉ có khoảng 20 thành phần. Phần còn lại viết tay trong từng tính năng: 26 `<button>`, 26 `<input>`, 5 `<textarea>`, 3 `<select>`, và khoảng 30 hằng chuỗi class khai riêng từng file.
- [Quy ước code](../10-quy-uoc-code.md) mục 3.2 cho phép viết nút biểu tượng tại chỗ, và dùng hằng class cho ô nhập viết tay. Hai câu này là đường để giao diện lệch nhau.
- Chủ dự án duyệt một bản mock mới (Studio) và muốn một bộ component dùng cho cả trang khách và quản trị.

## Các lựa chọn đã cân nhắc

1. **Thêm thư viện component** (Radix, shadcn/ui): có sẵn hành vi bàn phím, tiêu điểm. Nhưng thêm JS vào gói tải ngay đang sát ngân sách (NFR-07), trong khi `<dialog>`, `<details>`, `<select>`, radio của trình duyệt đã làm được những gì mock cần.
2. **Tự viết, chỉ thêm token và hằng class:** ít việc nhất, nhưng không chặn được việc viết tay, lặp lại đúng tình trạng hiện tại.
3. **Tự viết component trên thẻ HTML gốc, có kiểm tra tự động trong CI.**

## Quyết định

Chọn 3.

**Ba lớp.** (1) Token trong `@theme` của `apps/web/src/index.css`. (2) `components/`: component không biết nghiệp vụ; chỉ lớp này viết `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, `<dialog>`, `<details>`. (3) `features/*/components` và `app/`: ghép lớp 2 và lo bố cục.

**Thư mục.** Bỏ tầng `ui`, chia `components/` thành `actions/`, `forms/`, `display/`, `navigation/`, `overlays/`, `feedback/`. Một file một component, test nằm cạnh, import thẳng file (không có `index.ts` gom, để gói tải ngay không kéo theo component chưa dùng).

**Khi nào vào `components/`.** Component bọc thẻ HTML gốc: luôn vào, kể cả mới có một chỗ dùng. Component ghép từ các món đó: từ hai chỗ dùng. Khác nhau bằng `variant`, `size`, `tone`; `className` từ ngoài chỉ để đặt vị trí. Trang khách và quản trị dùng chung, khác nhau qua `data-density="compact"`.

**Kiểm tra.** `pnpm ui:guard` chạy trong job `check`: ngoài `components/` mà viết tay thẻ kể trên (trừ `type="hidden"`), ghi mã màu hex (trừ bảng màu sản phẩm) hay import hằng class thì báo lỗi. Chỗ cũ chưa chuyển nằm trong danh sách ngoại lệ, chỉ được ngắn đi.

**Token.** Chữ `#191a18`, đỏ nhấn `#e73812` (`#be3414` cho chữ nhỏ và nền có chữ trắng), viền `#e1e2df`, chữ phụ `#60635e`, nền quản trị `#f5f6f5`; trạng thái có cặp chữ/nền vàng, xanh dương, xanh lá, đỏ. Chữ Inter; Barlow Condensed 800 cho tiêu đề lớn (sửa 2026-12-25: mock ghi tên font là "Barlow" nhưng nhúng bản Condensed, dùng bản thường thì tiêu đề rộng và nhạt hơn hẳn); số `tabular-nums`. Nút trang khách dạng viên thuốc; nút và ô nhập quản trị bo 6 px, khung 10 px, hộp thoại 14 px. Font vẫn tự host qua Fontsource, chỉ gói latin và vietnamese, như ADR-0015.

## Hệ quả

- (+) Sửa một lần, mọi trang đổi theo; CI chặn viết tay trở lại.
- (+) Không thêm thư viện.
- (−) Tự lo bàn phím và tiêu điểm cho ngăn kéo, gợi ý tìm kiếm, lịch chọn ngày; phải có test.
- (−) Trong lúc chuyển, trang thật có lúc lẫn kiểu cũ và mới, vì mỗi lần merge là một lần deploy.
- **Xem lại khi:** một component cần hành vi trình duyệt không có sẵn và tự viết quá khoảng 150 dòng.
