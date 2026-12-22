# Stride: hướng dẫn cho Claude

Cửa hàng đồ thể thao trực tuyến; monorepo pnpm gồm `apps/api` (Express 5 + Prisma 7 + PostgreSQL 17) và `apps/web` (React 19 + Vite + React Router + TanStack Query + Tailwind 4). Trao đổi với người dùng bằng **tiếng Việt**.

Tài liệu là nguồn sự thật: đọc phần liên quan trong `docs/` trước khi code. Mục lục ở `README.md`.

## Ai viết gì (phương án B, `docs/10-contributing.md` mục 1)

Mỗi story trong `docs/09-roadmap.md` có cột "Ai":
- 🤖: Claude viết, người dùng review.
- 🤝: người dùng viết phần lõi, Claude viết phần còn lại.
- 🧑: **người dùng tự code**. Claude chỉ gợi ý khi được hỏi, và review PR. **Không viết code thay** cho story 🧑, kể cả khi đang làm story khác cần tới nó: dừng lại và báo.

Luật nghiệp vụ cốt lõi (lọc sản phẩm, đặt hàng, tồn kho, trạng thái đơn, xác thực) luôn là 🧑.

## Cấu trúc và quy tắc tầng (`docs/03-architecture.md` mục 3)

```
apps/api/src/
  app.ts          createApp(): lắp middleware và routes, không listen
  server.ts       listen, tắt êm
  config.ts       env qua Zod, fail-fast; import `config`, không đọc process.env ở nơi khác
  routes/         *.routes.ts: URL → middleware → controller
  controllers/    *.controller.ts: đọc req → gọi service → trả res; không có luật nghiệp vụ
  services/       *.service.ts: luật nghiệp vụ, transaction; không biết HTTP
  models/         hàm thuần (Money, pricing, máy trạng thái); không import tầng nào khác
  validators/     *.schema.ts: Zod
  middlewares/    request-id, error-handler, authenticate…
  utils/          app-error, logger, prisma
  generated/      Prisma Client (sinh ra, không commit, không sửa)
apps/api/tests/   unit/*.test.ts · integration/*.int.test.ts · support/
apps/web/src/     pages/ · components/ · api/ · hooks/ · lib/
```

- Mũi tên một chiều: `routes → controllers → services → models`. Chỉ `utils/prisma.ts` và `services/` được chạm Prisma.
- Lỗi nghiệp vụ: `throw new AppError('OUT_OF_STOCK', 409, { detail, errors })`. Mã lỗi nằm ở `docs/05-api.md` mục 3; thêm mã mới thì sửa cả tài liệu.
- Express 5 tự bắt lỗi của handler `async`; không viết `asyncHandler`.
- `$transaction` chỉ trong service. Tiền là số nguyên VND (ADR-0004).
- Muốn đổi một quy tắc thì sửa `.dependency-cruiser.cjs` cùng tài liệu trong một PR.

## Đặt tên

- File và thư mục `kebab-case` **ở mọi nơi**, kể cả component React: `product-card.tsx` export `ProductCard`.
- Hậu tố tầng chỉ nằm đúng thư mục: `.routes.ts` trong `routes/`, `.controller.ts` trong `controllers/`… (`.ls-lint.yml`).
- Import tương đối trong TypeScript ghi đuôi `.ts`/`.tsx`.
- Không `any`, không `console.log` (dùng `logger` hoặc `process.stdout.write` trong script), luôn `===`.
- Comment giải thích **vì sao**, viết bằng tiếng Việt.

## Test (`docs/07-test-plan.md`)

- Tên test ghi ID yêu cầu: `it('FR-ORD-02: rolls back every line when one SKU is short')`. `pnpm trace` dựa vào đó.
- Integration test dùng PostgreSQL thật (Testcontainers), không mock database; `beforeEach(resetDatabase)`; dữ liệu tạo bằng factory trong `tests/support/factories.ts`, không dựa vào seed.
- Thời gian truyền vào qua tham số `now`, không gọi `new Date()` trong `models/`.

## Lệnh

| Lệnh | Việc |
|---|---|
| `pnpm infra:up` | PostgreSQL dev (cổng 55432) |
| `pnpm db:migrate` / `pnpm db:seed` | Migration (kèm `prisma generate`) / dữ liệu mẫu |
| `pnpm dev` | API :3000 + web :5173. Windows: nếu API không lên, dùng `pnpm dev:api` và `pnpm dev:web` (#20) |
| `pnpm typecheck && pnpm lint && pnpm boundaries && pnpm format:check && pnpm test && pnpm trace` | Đúng bộ kiểm tra của CI |

Prisma chặn `migrate reset` khi AI chạy: không lách, hỏi người dùng.

## Quy trình mỗi story (`docs/10-contributing.md`)

1. Issue có acceptance criteria và checklist task.
2. Nhánh `<loại>/<ID>-<mô-tả>` từ `main`, ví dụ `feat/CAT-03-loc-san-pham`.
3. Commit theo Conventional Commits, có `Closes #<issue>`. **Không thêm dòng `Co-Authored-By` hay dòng ghi công Claude** vào commit hay PR.
4. PR theo `.github/pull_request_template.md`, diff dưới 400 dòng; tài liệu sửa trong cùng PR.
5. Squash merge khi CI (`check`, `pr-title`) xanh. `main` có ruleset: không push thẳng.
