# Stride

Cửa hàng đồ thể thao trực tuyến: giày, quần áo, phụ kiện. Khách lọc theo giới tính, môn, size, màu, giá; chọn phối màu và size; đặt hàng COD. Nhân viên quản lý tồn kho và xử lý đơn. Thiết kế để **không bao giờ bán quá số hàng đang có**, kể cả khi nhiều người cùng mua món cuối cùng.

> **Trạng thái:** M5 đã xong. Ngoài bản 1 hoàn chỉnh (M4) và trang chủ (M4.5), khách thanh toán online qua VNPay sandbox, nhận email cho mỗi bước của đơn (outbox, hàng đợi BullMQ trên Redis, worker riêng), và thêm hàng vào giỏ khi chưa đăng nhập. API và worker xuất metrics cho Prometheus và Grafana; CI có thêm quét secret, và mutation testing chạy hằng tuần. E2E có bốn hành trình, trong đó có thanh toán online. Mốc tiếp theo: M6 (Docker, CI/CD, deploy lên VPS); sau đó M7 đo hiệu năng trên VPS tới giới hạn rồi thêm thành phần.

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

E2E trên trình duyệt thật: `pnpm e2e`, không cần `.env` hay `pnpm infra:up` ([08. Vận hành](docs/08-operations.md#e2e)).

## Tài liệu

| Muốn biết | Đọc |
|---|---|
| **Đọc hiểu cả cửa hàng: mọi use case trong một câu chuyện, kèm code** | [Một tuần ở Stride](docs/cau-chuyen-stride.md) |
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
| Hệ thống chịu được bao nhiêu, vì sao có từng thành phần | [11. Nhật ký hiệu năng](docs/11-nhat-ky-hieu-nang.md) |
| Sắp làm gì về dữ liệu và AI | [12. Kế hoạch dữ liệu và AI](docs/12-ke-hoach-du-lieu-va-ai.md) |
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
