# Frontend Structure — Next.js (chuẩn của STRIDE)

> Backend: [CODE-STRUCTURE.md](CODE-STRUCTURE.md) · Công nghệ: [TECH-STACK.md](TECH-STACK.md)

## 1. Nguyên tắc
1. **`app/` chỉ để định tuyến.** `page.tsx`/`layout.tsx` mỏng: đọc params, gọi hàm của feature, ghép component. Không chứa logic hay markup lớn.
2. **Gom theo tính năng, không theo loại file.** Mọi thứ của một tính năng (gọi API, kiểu, component, nội dung tĩnh) nằm chung một thư mục, giống cách backend gom theo bounded context.
3. **Phụ thuộc một chiều:** `app → features → shared`. `shared` không biết gì về `features`; `features` không import `app`. ESLint (`no-restricted-imports`) chặn chiều ngược lại, vai trò giống ArchUnit ở backend.
4. **Server Component mặc định.** Chỉ thêm `"use client"` cho component cần state, effect hoặc sự kiện trình duyệt (ví dụ `announcement-bar`, `mobile-menu`).
5. **Dữ liệu gọi từ server** (`import "server-only"`), cache bằng `"use cache"` + `cacheLife`. Trình duyệt không gọi thẳng API cho dữ liệu hiển thị ban đầu.
6. **Kiểu dữ liệu của API không viết tay.** Mọi kiểu request/response lấy từ `shared/api/schema.d.ts`, sinh từ hợp đồng OpenAPI (ADR-0006); feature chỉ đặt tên gọn cho chúng trong `types.ts`.

## 2. Cây thư mục

```
frontend/src/
├── app/                               ĐỊNH TUYẾN
│   ├── layout.tsx                     gốc: <html>, font, metadata
│   ├── not-found.tsx
│   ├── globals.css
│   ├── (storefront)/                  route group cho trang khách (không thêm gì vào URL)
│   │   ├── layout.tsx                 thanh thông báo + header + footer
│   │   ├── page.tsx                   trang chủ
│   │   └── [category]/page.tsx        /nam-giay-chay-bo   (PLP-10)
│   └── (admin)/                       (M2) layout riêng cho trang quản trị
│
├── features/                          TÍNH NĂNG (đặt tên theo nghiệp vụ, khớp module backend khi có thể)
│   ├── catalog/
│   │   ├── api.ts                     getCategoryTree() — server-only, có cache
│   │   ├── types.ts                   tên gọn cho kiểu trong schema.d.ts (CategoryNode = components["schemas"]["CategoryNode"])
│   │   ├── category-url.ts            luật URL danh mục: categoryHref, findCategoryTrail
│   │   └── components/category-header.tsx
│   ├── navigation/                    NAV-01..09
│   │   ├── content.ts                 nội dung tĩnh: thông báo, link tiện ích, cột footer
│   │   └── components/                site-header, mega-menu, mobile-menu, announcement-bar, site-footer
│   └── home/components/hero.tsx
│
└── shared/                            DÙNG CHUNG, không biết nghiệp vụ
    ├── api/http.ts                    api (openapi-fetch có kiểu): base URL, timeout 3 s; unwrap(): bóc envelope { data }, ném lỗi khi không 2xx
    ├── api/schema.d.ts                SINH TỪ docs/api/openapi.yaml (npm run api:types), không sửa tay
    ├── config/routes.ts               mọi URL cố định của storefront
    └── ui/icons.tsx                   (M2+) nút, input… của shadcn/ui đặt ở shared/ui
```

Một feature lớn dần thì thêm thư mục con theo đúng mẫu: `components/`, `hooks/`, `actions.ts` (Server Actions), `schemas.ts` (Zod cho form). Không tạo thư mục trước khi có file.

## 3. Luật phụ thuộc

| Từ \ Đến | `app` | `features/*` | `shared` |
|---|---|---|---|
| `app` | ✓ | ✓ | ✓ |
| `features/x` | ✗ | ✓ (feature khác: chỉ qua file công khai như `api.ts`, `types.ts`, `components/*`) | ✓ |
| `shared` | ✗ | ✗ | ✓ |

## 4. Đặt tên

| Thứ | Quy ước | Ví dụ |
|---|---|---|
| File và thư mục | kebab-case | `site-header.tsx`, `category-url.ts` |
| Component | PascalCase, named export | `export function SiteHeader()` |
| Hằng nội dung | UPPER_SNAKE_CASE | `FOOTER_COLUMNS`, `ROUTES` |
| URL storefront | tiếng Việt không dấu, kebab-case | `/gio-hang`, `/tra-cuu-don-hang` |
| URL danh mục | một đoạn, ghép từ đường dẫn cây | `nam/giay/chay-bo` → `/nam-giay-chay-bo` |
| URL sản phẩm | `/{slug}/{articleCode}.html` | (M2, PDP-01) |

Ngoại lệ là các file Next.js quy định tên: `page.tsx`, `layout.tsx`, `not-found.tsx`, `[category]`.

## 5. Kiểm tra tự động

| Lệnh | Kiểm gì |
|---|---|
| `npm run format:check` | Prettier, có sắp xếp class Tailwind |
| `npm run lint` | ESLint của Next.js và luật phụ thuộc ở §3 |
| `npm run typecheck` | Sinh kiểu route rồi chạy `tsc` |
| `npm run build` | Build production |

CI chạy cả bốn lệnh cho mỗi PR.
