# ADR-0016: Cấu trúc frontend theo Bulletproof React

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-24
- **Story:** UI-01 (làm cùng đợt đổi giao diện)
- **Thay thế:** [ADR-0009](0009-frontend-chia-theo-tinh-nang.md)

## Bối cảnh

- ADR-0009 chia web theo tính năng và để phẳng trong mỗi tính năng. Nó ghi sẵn điều kiện xem lại: "một tính năng vượt khoảng 25 file". Đến M7, `admin/` có 34 file, `catalog/` 31, `orders/` 21, `shared/` 34 (cả `ui/`).
- Trong một thư mục phẳng, trang, component, hook, file gọi API và test nằm lẫn nhau, chỉ phân biệt bằng hậu tố. Người mới phải đọc hết tên file mới biết đâu là trang.
- Trang nằm trong tính năng nên trang nào cần nhiều tính năng (chi tiết sản phẩm dùng `cart`, `favorites`, `reviews`; thanh toán dùng `cart`, `account`) khiến tính năng import chéo nhau.
- `shared/` gom cả giao diện, client HTTP, hook, hàm định dạng vào một chỗ.
- Cấu trúc tự đặt ra khó so với tài liệu bên ngoài. Chủ dự án muốn theo một cấu trúc có người dùng rộng rãi.

## Các lựa chọn đã cân nhắc

1. **Giữ ADR-0009, chỉ chia thư mục con cho tính năng lớn.** Ít thay đổi nhất. Nhược điểm: mỗi tính năng một kiểu, vẫn là cấu trúc tự đặt.
2. **Feature-Sliced Design** (app, pages, widgets, features, entities, shared; mỗi slice chia segment `ui`, `api`, `model`). Có đặc tả và công cụ lint riêng. Nhược điểm: sáu lớp và khái niệm entity, widget là nhiều so với một cửa hàng khoảng 230 file; phải tách lại hầu hết tính năng.
3. **Bulletproof React** (alan2207/bulletproof-react, `docs/project-structure.md`). `app/` chứa router, provider và `routes/` (các trang). Phần dùng chung tách thành `components/`, `hooks/`, `lib/`, `utils/`, `types/`, `testing/`. Mỗi `features/<x>/` chỉ có các thư mục nó cần trong `api/`, `components/`, `hooks/`, `stores/`, `utils/`. Phụ thuộc một chiều: dùng chung → `features/` → `app/`.

## Quyết định

Chọn **phương án 3**, giữ `index.ts` làm API công khai của mỗi tính năng. Bulletproof khuyên không dùng barrel; chủ dự án chọn giữ vì luật "chỉ import qua `index.ts`" đã có sẵn và kiểm được.

```
src/
  main.tsx              render AppProvider + RouterProvider
  app/
    provider.tsx        QueryClient và provider dùng chung
    router.tsx          bảng route, tải riêng trang
    layouts/            khung trang khách (header, footer, menu) và khung quản trị
    routes/             trang, chia theo vùng: products/, auth/, checkout/, account/, admin/
  components/ui/        Button, TextField, Icon… (ADR-0015)
  hooks/                hook không gắn tính năng (use-form-submit, use-now…)
  lib/                  api-client (fetch, ApiError, access token), browser
  utils/                hàm thuần: định dạng, nhãn, đọc form, tham số URL
  types/                kiểu API mà nhiều tính năng cùng dùng
  testing/              render, setup, mocks/ (server giả)
  features/<x>/
    api/                *-api.ts (gọi server, kiểu phản hồi) và use-*.ts (hook TanStack Query)
    components/         component của tính năng
    hooks/              hook không gọi API
    stores/             trạng thái phía trình duyệt (giỏ tạm)
    utils/              đường dẫn, tham số, câu báo lỗi
    index.ts            những gì app/ và tính năng khác được dùng
```

- Import trong cùng thư mục dùng `./`; còn lại dùng `@/` (từ `src/`). Alias khai ở `tsconfig.app.json`, `vite.config.ts` và `tsConfig` của dependency-cruiser.
- Trang ở `app/routes/` lắp các tính năng lại. Tính năng vẫn được dùng tính năng khác qua `index.ts` khi component cần (thẻ sản phẩm có nút tim, đơn hàng có tổng tiền của giỏ).
- Kiểu dữ liệu nhiều tính năng cùng trả về nằm ở `types/` để không thành vòng lặp (thẻ sản phẩm: `catalog` dùng nút tim của `favorites`, `favorites` trả về thẻ của `catalog`).
- `dependency-cruiser` kiểm:
  - `web-shared-is-leaf`: `components/`, `hooks/`, `lib/`, `utils/` không import `features/`, `app/`, `testing/`;
  - `web-features-no-app`: tính năng không import `app/`;
  - `web-features-through-index`, `web-app-features-through-index`: dùng tính năng khác chỉ qua `index.ts` (test ở `app/` được lấy kiểu bên trong để dựng dữ liệu giả);
  - `web-testing-only-in-tests`: chỉ test import `testing/`;
  - `web-data-no-ui`: `api/`, `stores/`, `utils/`, `hooks/`, `lib/` không import `.tsx` (import chỉ lấy kiểu thì được);
  - `web-api-no-hooks`: `*-api.ts` không import hook;
  - `no-circular` có sẵn.

## Hệ quả

- (+) Nhìn cây thư mục là biết vai trò: trang ở `app/routes/`, gọi API ở `api/`. Thứ tự lớp kiểm bằng thư mục, không dựa vào hậu tố.
- (+) Cấu trúc có tài liệu bên ngoài; người đã biết Bulletproof đọc được ngay.
- (+) Trang ghép nhiều tính năng nằm ở `app/`, nên phụ thuộc chéo giữa các tính năng ít đi.
- (−) Thư mục sâu hơn; nhiều thư mục chỉ có một hai file (`features/favorites/components/`).
- (−) `index.ts` dài hơn vì trang ở `app/routes/` cần dùng nhiều thứ của tính năng.
- (−) Một lần dời gần 190 file: lịch sử `git log` của từng file cần `--follow`.
- **Xem lại khi:** `app/routes/` hay một `features/<x>/components/` vượt khoảng 25 file thì chia tiếp theo vùng.
