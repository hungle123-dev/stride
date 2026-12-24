# ADR-0009: Frontend chia theo tính năng

- **Trạng thái:** Thay thế bởi [ADR-0016](0016-frontend-theo-bulletproof-react.md)
- **Ngày:** 2026-12-22
- **Story:** #104 (sau WEB-11)

## Bối cảnh

- Từ M1, `apps/web/src/` chia theo loại file: `api/`, `hooks/`, `components/`, `pages/`, `lib/`. Lần sắp xếp ở #100 thêm `messages/` và chia `components/` theo vùng.
- Sau M3 có 86 file. Một tính năng như giỏ hàng nằm ở 6 chỗ: `api/cart.ts`, `hooks/use-cart.ts`, `messages/cart-errors.ts`, `components/cart/`, `components/layout/cart-link.tsx`, `pages/cart-page.tsx`. Sửa một tính năng phải mở từng ấy thư mục.
- `pages/` có 21 file để phẳng, trộn trang danh mục, tài khoản, giỏ, đơn. Muốn chia `pages/` theo vùng như `components/` thì cùng một vùng bị chia hai lần ở hai nơi.
- M4 thêm khu quản trị (sản phẩm, tồn kho, đơn), nên các vấn đề trên sẽ nặng thêm.

## Các lựa chọn đã cân nhắc

1. **Giữ chia theo loại, thêm thư mục con ở `pages/`** như đã làm với `components/`: ít thay đổi nhất. Nhược điểm: một tính năng vẫn rải ra nhiều thư mục; vùng được khai báo lặp ở `components/` và `pages/`.
2. **Chia theo tính năng, mỗi tính năng có thư mục con theo loại** (`features/cart/{api,hooks,components,pages}/`): quen thuộc. Nhược điểm: mỗi tính năng chỉ 8–16 file mà chia thêm 4 cấp thì toàn thư mục một hai file.
3. **Chia theo tính năng, trong tính năng để phẳng và phân biệt bằng tên file**: một tính năng nằm gọn một thư mục. Nhược điểm: luật "trang → component → hook → api" phải kiểm tra theo tên file thay vì theo thư mục.

## Quyết định

Chọn **phương án 3**:

- `app/`: lắp ráp ứng dụng (router, khung trang, header, menu). Không có luật nghiệp vụ. Không ai import `app/` ngoài `main.tsx` và `test/`.
- `features/<tên>/`: `catalog`, `auth`, `account`, `cart`, `orders`; M4 thêm `admin`. Tên file nói vai trò:
  - `*-page.tsx`: trang;
  - `use-*.ts`: hook TanStack Query;
  - `*-api.ts`: gọi server và kiểu dữ liệu;
  - `*-errors.ts`: đổi lỗi API thành câu báo;
  - `.tsx` còn lại: component.
- Tính năng khác chỉ dùng một tính năng qua `index.ts` của nó. `index.ts` chỉ export đúng những gì đang được dùng từ ngoài.
- `shared/`: `api-client.ts` (fetch, `ApiError`, access token), `ui/`, hàm định dạng, `form-errors.ts`, trang không tìm thấy. Không import `features/` hay `app/`.
- Test nằm cạnh file nó test. `test/` chứa hàm render và server giả dùng chung.
- Kiểm tra bằng `dependency-cruiser`: `web-shared-is-leaf`, `web-only-entry-imports-app`, `web-features-through-index`, `web-components-no-pages`, `web-data-no-ui`, `web-api-no-hooks`, và `no-circular` có sẵn.

## Hệ quả

- (+) Sửa một tính năng thường chỉ mở một thư mục. `index.ts` cho thấy ngay tính năng đó bị chỗ khác phụ thuộc vào những gì.
- (+) Phụ thuộc giữa các tính năng hiện rõ và được kiểm tra: `orders` dùng `cart`, `account`, `auth`; `catalog` dùng `cart` (nút thêm vào giỏ); `cart` dùng `catalog` (liên kết về sản phẩm).
- (−) Thứ tự lớp trong một tính năng dựa vào quy ước đặt tên. Đặt sai hậu tố thì luật không thấy.
- (−) Thêm một bước khi dùng chéo: phải export trong `index.ts`.
- **Xem lại khi:** một tính năng vượt khoảng 25 file thì tách thành hai tính năng, hoặc chia thư mục con cho riêng tính năng đó.
