# Stride

Cửa hàng đồ thể thao trực tuyến: giày, quần áo, phụ kiện. Khách lọc theo giới tính, môn, size, màu, giá; chọn phối màu và size; đặt hàng COD. Nhân viên quản lý tồn kho và xử lý đơn. Thiết kế để **không bao giờ bán quá số hàng đang có**, kể cả khi nhiều người cùng mua món cuối cùng.

> **Trạng thái:** M3 đã xong: giỏ hàng; đặt hàng trong một transaction, có `Idempotency-Key`; chống bán quá tồn kho (50 người tranh món cuối: đúng 1 đơn); xem và huỷ đơn; các trang giỏ, thanh toán, đơn của tôi. Mốc tiếp theo: M4 (quản trị và trạng thái đơn).

## Công nghệ

Express 5 · React 19 · TypeScript · Prisma · PostgreSQL 17 · Vite · Tailwind · Vitest · Docker. Lý do chọn: [ADR-0001](docs/adr/0001-technology-stack.md).

## Chạy trên máy

Cần Node ≥ 22.12, pnpm 10, Docker đang chạy.

```sh
pnpm install
cp .env.example .env
pnpm infra:up      # PostgreSQL
pnpm db:migrate    # tạo bảng
pnpm db:seed       # dữ liệu mẫu
pnpm dev           # API http://localhost:3000 · Web http://localhost:5173
```

> **Windows:** nếu `pnpm dev` không mở được API (cổng 3000), chạy hai terminal: `pnpm dev:api` và `pnpm dev:web` ([#20](https://github.com/hungle123-dev/stride/issues/20)).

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
