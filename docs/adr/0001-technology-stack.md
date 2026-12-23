# ADR-0001: Bộ công nghệ: Express + React + TypeScript + Prisma + PostgreSQL

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-22
- **Story:** INF-01

## Bối cảnh

- Dự án học tập và portfolio, một người làm. Mục tiêu là luyện các kỹ năng của bộ bài `LearningSE/Lessons` (thiết kế, transaction, locking, idempotency, test, DevOps).
- Người làm muốn dùng **Express + React**.
- Dữ liệu có quan hệ rõ ràng (sản phẩm → phối màu → SKU, đơn → dòng) và cần **transaction ACID** cùng **ràng buộc toàn vẹn** (tồn kho ≥ 0).
- Ngân sách hạ tầng bằng 0 (tới M7 chạy trên máy; M8 deploy lên VPS có sẵn).

## Các lựa chọn đã cân nhắc

**Backend**
1. **Express 5:** tối giản, phổ biến nhất, tự lắp từng phần (validate, lỗi, cấu trúc) nên **thấy rõ từng tầng**. Nhược điểm: không có sẵn cấu trúc, dễ viết lộn xộn nếu không có quy ước.
2. **NestJS:** có sẵn module, DI, decorator. Nhược điểm: nhiều "phép màu" che mất cái cần học; không phải lựa chọn của người làm.
3. **Fastify:** nhanh hơn, có sẵn schema. Nhược điểm: ít tài liệu tiếng Việt và ít ví dụ hơn Express.

**Truy cập database**
1. **Prisma:** schema rõ ràng, migration tích hợp, kiểu TypeScript tự sinh. Nhược điểm: điều kiện kiểu `stock >= qty` trong `UPDATE` phải dùng `updateMany` hoặc SQL thô; CHECK constraint phải viết SQL tay.
2. **Drizzle:** gần SQL hơn. Nhược điểm: hệ sinh thái nhỏ hơn.
3. **SQL thuần (`pg`):** học SQL sâu nhất. Nhược điểm: tự lo kiểu dữ liệu và migration, chậm ở giai đoạn đầu.

**Database:** **PostgreSQL** (transaction, CHECK, partial index, GIN, `unaccent`) hay MongoDB (không hợp với dữ liệu quan hệ và yêu cầu ACID nhiều bảng).

**Frontend:** **React + Vite (SPA)** hay Next.js (SSR tốt cho SEO, nhưng thêm một tầng server thứ hai, làm mờ ranh giới với Express).

## Quyết định

- **API:** Node.js ≥ 22, Express 5, TypeScript (strict), Zod (validate, sinh OpenAPI), Prisma, pino, Vitest + Supertest + Testcontainers.
- **Database:** PostgreSQL 17.
- **Web:** React 19, Vite, React Router, TanStack Query, Tailwind CSS. Không dùng thư viện hiệu ứng ([ADR-0010](0010-khong-dung-thu-vien-hieu-ung.md)); ban đầu dự định dùng Motion ở M4.5.
- **Công cụ:** pnpm workspace ([ADR-0006](0006-monorepo-pnpm.md)), oxlint, Prettier, Docker Compose, GitHub Actions.

## Hệ quả

- (+) Ranh giới rõ: React chỉ hiển thị, Express giữ mọi luật nghiệp vụ.
- (+) PostgreSQL bảo vệ luật quan trọng nhất (tồn kho ≥ 0) ở tầng dữ liệu, không chỉ dựa vào code.
- (−) SPA kém SEO hơn SSR. Chấp nhận vì đây không phải mục tiêu của dự án học.
- (−) Express không có cấu trúc sẵn. Bù lại bằng [ADR-0002](0002-mvc-service.md) và `dependency-cruiser`.
- **Xem lại khi:** cần SEO thật (chuyển trang danh mục sang SSR), hoặc Prisma cản trở truy vấn phức tạp ở M6 (dùng SQL thô cho riêng truy vấn đó).
