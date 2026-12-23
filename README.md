# Stride

Cửa hàng đồ thể thao trực tuyến: giày, quần áo, phụ kiện. Khách lọc theo giới tính, môn, size, màu, giá; chọn phối màu và size; đặt hàng COD. Nhân viên quản lý tồn kho và xử lý đơn. Thiết kế để **không bao giờ bán quá số hàng đang có**, kể cả khi nhiều người cùng mua món cuối cùng.

> **Trạng thái:** M4.5 đã xong. Bản 1 hoàn chỉnh (M4) có thêm trang chủ theo bố cục cửa hàng thể thao: banner, ba băng chuyền sản phẩm, ô theo giới tính, loại hàng và môn. Mỗi PR chạy Lighthouse (LCP ≤ 2,5 s, CLS ≤ 0,1 ở trang chủ, danh sách, chi tiết) và E2E gồm ba hành trình (mua hàng, xử lý đơn, huỷ đơn), mua hàng chỉ bằng bàn phím và trang chủ. Trang quản trị `/admin` quản lý sản phẩm, tồn kho và trạng thái đơn. Mốc tiếp theo: M5 (Docker, CI/CD, staging).

## Công nghệ

Express 5 · React 19 · TypeScript · Prisma · PostgreSQL 17 · Vite · Tailwind · Vitest · Docker. Lý do chọn: [ADR-0001](docs/adr/0001-technology-stack.md).

## Chạy trên máy

Cần Node ≥ 22.12, pnpm 10, Docker đang chạy.

```sh
pnpm install
cp .env.example .env
pnpm infra:up      # PostgreSQL, Redis, Mailpit
pnpm db:migrate    # tạo bảng
pnpm db:seed       # dữ liệu mẫu
pnpm dev           # API http://localhost:3000 · worker · Web http://localhost:5173 · email http://localhost:8025
```

> **Windows:** nếu `pnpm dev` không mở được API (cổng 3000), chạy ba terminal: `pnpm dev:api`, `pnpm dev:worker` và `pnpm dev:web` ([#20](https://github.com/hungle123-dev/stride/issues/20)).

E2E trên trình duyệt thật: `pnpm e2e`, không cần `.env` hay `pnpm infra:up` ([08. Vận hành](docs/08-operations.md#e2e)).

## Tài liệu

| Muốn biết | Đọc |
|---|---|
| Làm gì, cho ai, đo thành công thế nào | [01. PRD](docs/01-prd.md) |
| Hệ thống phải làm chính xác điều gì | [02. SRS](docs/02-srs.md) |
| Hệ thống gồm những phần nào, nói chuyện với nhau ra sao | [03. Kiến trúc](docs/03-architecture.md) |
| Dữ liệu lưu thế nào | [04. Database](docs/04-database.md) |
| Web gọi API ra sao | [05. API](docs/05-api.md) |
| Bảo vệ hệ thống thế nào | [06. Bảo mật](docs/06-security.md) |
| Làm sao biết hệ thống đúng | [07. Test plan](docs/07-test-plan.md) |
| Chạy, cấu hình, theo dõi | [08. Vận hành](docs/08-operations.md) |
| Đang ở đâu, làm gì tiếp | [09. Lộ trình và backlog](docs/09-roadmap.md) |
| Viết code thế nào cho nhất quán | [10. Quy ước code](docs/10-quy-uoc-code.md) |
| Vì sao quyết định như vậy | [ADR](docs/adr/README.md) |
| Từ này nghĩa là gì | [Thuật ngữ](docs/glossary.md) |

**Mới vào dự án?** Đọc theo thứ tự: PRD (mục 0–3) → Thuật ngữ → Kiến trúc → Lộ trình.

`pnpm install` tự cài hook trước commit (lefthook): Prettier, oxlint, ls-lint chạy trên file đã stage.

## Cấu trúc

```
apps/api     Express + Prisma (MVC + Service)
apps/web     React + Vite
docs/        Tài liệu, ADR
compose.yaml PostgreSQL cho máy dev
```
