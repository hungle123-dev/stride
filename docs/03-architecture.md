# 03. Kiến trúc

| Trạng thái | Cập nhật | Quyết định liên quan |
|---|---|---|
| Đã duyệt | 2026-12-30 | [ADR-0001](adr/0001-technology-stack.md), [ADR-0002](adr/0002-mvc-service.md), [ADR-0006](adr/0006-monorepo-pnpm.md), [ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md), [ADR-0019](adr/0019-api-chia-theo-module.md) |

Tài liệu này mô tả hệ thống **gồm những phần nào và chúng nói chuyện với nhau thế nào**, theo mô hình C4 (bài G3.06). Lý do của từng lựa chọn nằm trong ADR.

## 1. Mức 1: ngữ cảnh hệ thống

```mermaid
flowchart LR
    customer["👤 Khách hàng<br/>Duyệt, mua hàng"]
    admin["👤 Nhân viên<br/>Quản lý hàng, xử lý đơn"]
    stride["🟦 Stride<br/>Website bán đồ thể thao"]
    email["⬜ Dịch vụ email"]
    pay["⬜ VNPay (sandbox)"]
    r2["⬜ Cloudflare R2<br/>ảnh, sao lưu"]

    customer -- HTTPS --> stride
    admin -- HTTPS --> stride
    stride -- gửi email --> email
    stride -- "chuyển khách sang trả,<br/>nhận IPN, tra cứu" --> pay
    stride -- lưu file --> r2
```

Hệ thống ngoài hỏng thì cửa hàng vẫn bán COD được; email nằm chờ, ảnh cũ vẫn hiện.

## 2. Mức 2: container

```mermaid
flowchart LR
    browser["Trình duyệt"]
    subgraph stride [Stride]
        web["<b>Web app</b><br/>React + Vite (SPA)<br/>Trang khách + /admin"]
        api["<b>API</b><br/>Node.js + Express 5<br/>REST JSON /api/v1"]
        db[("<b>PostgreSQL 17</b><br/>Sản phẩm, tồn kho,<br/>giỏ, đơn, người dùng, outbox")]
        worker["<b>Worker</b><br/>Node.js, cùng code với API<br/>relay outbox, gửi email, job theo lịch"]
        redis[("<b>Redis 8</b><br/>Hàng đợi BullMQ, bộ đếm")]
    end
    smtp["Máy chủ SMTP<br/>(Resend trên VPS, Mailpit ở máy dev)"]
    browser -- tải HTML/JS/CSS --> web
    browser -- "fetch JSON (access token)<br/>cookie refresh token" --> api
    api -- "Prisma (SQL)" --> db
    worker -- "đọc outbox (SQL)" --> db
    worker -- "BullMQ" --> redis
    worker -- SMTP --> smtp
```

| Container | Công nghệ | Trách nhiệm | Không làm |
|---|---|---|---|
| Web app | React 19, Vite, React Router, TanStack Query, Tailwind | Hiển thị, điều hướng, giữ trạng thái giao diện, cache dữ liệu đọc | Tính giá, kiểm tra quyền (chỉ ẩn nút cho dễ dùng) |
| API | Express 5, TypeScript, Zod, Prisma, pino | Mọi luật nghiệp vụ, xác thực, phân quyền, transaction | Render HTML |
| PostgreSQL | PostgreSQL 17 | Nguồn sự thật duy nhất; ràng buộc toàn vẹn (`CHECK stock >= 0`, unique) | |
| Worker | Cùng code và `config.ts` với API, BullMQ | Chuyển sự kiện từ outbox sang hàng đợi, gửi email, job theo lịch ([ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md)) | Nhận request HTTP |
| Redis | Redis 8, `noeviction`, AOF | Giữ job của BullMQ | Lưu dữ liệu nghiệp vụ. API chỉ đếm giới hạn ở đây, Redis hỏng thì đếm trong bộ nhớ ([ADR-0021](adr/0021-dem-gioi-han-tren-redis.md)) |
| Cache | Redis 8 thứ hai, `allkeys-lru`, không ghi đĩa | Lưu phản hồi danh mục công khai 30 giây, Nginx giữ thêm 2 giây ([ADR-0023](adr/0023-cache-danh-muc-tren-redis-rieng.md)) | Lưu thứ không tính lại được. Hỏng thì API đọc database (NFR-14) |

**Khi chạy trên máy:** Vite dev server (`:5173`) proxy `/api` sang API (`:3000`), nên trình duyệt chỉ thấy một origin và không cần cấu hình CORS. **Khi triển khai:** Nginx đứng sau Cloudflare, trả file tĩnh của web và chuyển `/api/` sang API, nên vẫn chỉ có một origin ([08. Vận hành](08-operations.md), [ADR-0014](adr/0014-deploy-vps-docker-compose.md)). Production chạy thêm Prometheus, Grafana, Tempo để theo dõi và một container sao lưu database.

## 3. Mức 3: thành phần bên trong API (MVC + Service + Repository)

```mermaid
flowchart TB
    req(["HTTP request"]) --> mw1
    subgraph express [Express app]
        mw1["Middleware chung<br/>requestId · metrics · pino-http · helmet · json"]
        routes["<b>routes/</b><br/>URL → middleware → controller"]
        mw2["Middleware theo route<br/>authenticate · requireStaff · requirePermission · ipRateLimit · requireSameOrigin"]
        ctrl["<b>controllers/</b><br/>parseInput (Zod) → gọi service → trả res"]
        svc["<b>services/</b><br/>điều phối, luật nghiệp vụ,<br/>ranh giới transaction"]
        repo["<b>repositories/</b><br/>truy vấn database có tên"]
        models["<b>models/</b><br/>kiểu dữ liệu, máy trạng thái,<br/>Money, hàm thuần"]
        err["errorHandler<br/>AppError → problem+json"]
    end
    prisma["Prisma Client"] --> db[("PostgreSQL")]
    mw1 --> routes --> mw2 --> ctrl --> svc
    svc --> models
    svc --> repo
    repo --> models
    repo --> prisma
    ctrl -. lỗi .-> err
    svc -. throw AppError .-> err
```

### 3.1. Quy tắc phụ thuộc

API chia theo **module nghiệp vụ**, trong mỗi module chia **tầng** ([ADR-0019](adr/0019-api-chia-theo-module.md)). `shared/` là phần mọi module dùng chung, chia thư mục giống module.

**Giữa các module:**

- Module khác (và `app.ts`, `routes.ts`, `worker.ts`) chỉ được import qua `modules/<module>/index.ts`.
- `index.ts` được công bố thẳng hàm của repository (`export { … } from './repositories/…'`); trong module, chỉ service gọi repository (ADR-0019).
- `shared/` không import module nào. Không có import vòng.

```
notification → account, favorite, order
order → account, cart, catalog, payment, audit
dashboard → order, catalog, review
cart, favorite → catalog
review → catalog, audit
account, catalog → audit
```

**Trong một module**, mũi tên chỉ đi một chiều:

```
http (routes → controllers) → services → repositories → shared/infra/prisma
                                     ↘           ↙
                                       models
```

| Tầng | Được import | Không được import | Lý do |
|---|---|---|---|
| `http/*.routes.ts` | controllers, `shared/http` | services, repositories, models, infra | Route chỉ là bảng nối dây |
| `http/*.controller.ts` | services, schema (`*.schema.ts`), `shared/` | **prisma**, **repositories** | Controller mỏng: không có luật nghiệp vụ |
| `services/` | repositories, models, `infra/`, kiểu của schema, service khác, `index.ts` module khác | **express** (`Request`, `Response`), **prisma**, controller, route | Điều phối và luật nghiệp vụ, không biết HTTP lẫn cách đọc bảng ([ADR-0008](adr/0008-tang-repository.md)) |
| `repositories/` | `shared/infra/prisma.ts`, `generated/`, models | services, `http/`, express | Chỉ đọc ghi dữ liệu: mỗi hàm một truy vấn có tên, không có luật nghiệp vụ |
| `models/` | models cùng module, `shared/models`; của module khác chỉ lấy kiểu | mọi tầng khác | Hàm thuần, unit test không cần database |

Ngoài bảng trên: Prisma Client sinh ra (`generated/`) chỉ được import từ `shared/infra/prisma.ts` và `repositories/`; chỉ `services/` được import `repositories/` (`index.ts` chỉ công bố lại); router chỉ được công bố ở `index.ts`, rồi lắp ở `routes.ts` và `app.ts`; ở web, các luật theo Bulletproof React ở cuối mục này (ADR-0016).

`routes.ts` chặn cả nhánh `/admin` (`authenticate`, `requireStaff`, `requireStaffTwoFactor`) trước khi gắn router của bất kỳ module nào; router quản trị của module (`*-admin.routes.ts`) khai thêm quyền cụ thể cho từng route bằng `requirePermission` (bảng quyền ở `shared/models/role.ts`).

**Worker** ([ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md)) có hai tầng riêng. `worker.ts` lắp chúng lại, giống `routes.ts` lắp router:

| Tầng | Được import | Không được import | Lý do |
|---|---|---|---|
| `jobs/` | services, models, `shared/` | `http/`, repositories, prisma, `bullmq` | Giống controller: nhận dữ liệu job (không phải đối tượng `Job` của BullMQ), gọi service |
| `queues/` | `bullmq`, `shared/infra`, kiểu của models | services, repositories, jobs, `http/` | Chỉ bọc BullMQ: tên hàng đợi, tạo `Queue`/`Worker`, tuỳ chọn thử lại |

Chỉ `queues/`, `shared/infra/redis.ts` và `worker.ts` được import `bullmq` và `ioredis`; chỉ `notification/infra/mailer.ts` được import `nodemailer`; chỉ `worker.ts` (qua `index.ts`) dùng `jobs/`; chỉ `services/` và `worker.ts` được dùng `queues/`. `app.ts`, `server.ts` và `routes.ts` không được với tới `queues/`, `redis.ts` hay `mailer.ts`, kể cả gián tiếp: Redis hay SMTP hỏng thì API vẫn chạy (FR-NTF-04).

Mọi quy tắc nằm trong `.dependency-cruiser.cjs`, được kiểm tra bằng `pnpm boundaries` trên CI (INF-05). Muốn nới một quy tắc thì sửa cả file đó và bảng này trong cùng PR.

### 3.2. Cấu trúc thư mục

```
apps/api/
├── Dockerfile                   Image cho API, worker và `prisma migrate deploy`, cùng seed đã biên dịch ở dist-seed/ (ADR-0014); build từ gốc repo, `.dockerignore` ở gốc
├── prisma/
│   ├── schema.prisma            Model dữ liệu (nguồn sinh migration)
│   ├── migrations/
│   └── seed.ts                  Dữ liệu mẫu: danh mục, ~50 sản phẩm
├── src/
│   ├── app.ts                   createApp(): lắp middleware và routes, không listen
│   ├── server.ts                Đọc config, listen, tắt êm (graceful shutdown)
│   ├── worker.ts                Tiến trình worker: lắp jobs/ vào queues/, tắt êm (ADR-0011)
│   ├── config.ts                Đọc và kiểm tra biến môi trường bằng Zod, fail-fast
│   ├── routes.ts                Lắp router của các module dưới /api/v1, chặn /admin một lần cho cả nhánh
│   ├── modules/<module>/        index.ts (cửa duy nhất ra ngoài) và các thư mục cần dùng:
│   │   ├── http/                *.routes.ts, *.controller.ts, *.schema.ts (Zod)
│   │   ├── services/            <tài nguyên>.service.ts; phía quản trị <tài nguyên>-admin.service.ts
│   │   ├── repositories/        *.repository.ts (truy vấn Prisma, SQL)
│   │   ├── models/              hàm và kiểu miền thuần
│   │   ├── jobs/                *.job.ts: nhận dữ liệu job, gọi service
│   │   ├── queues/              *.queue.ts: bọc BullMQ
│   │   └── infra/               phần nói chuyện với bên ngoài: password.ts, mailer.ts, vnpay-api.ts, image-storage.ts
│   │       account (đăng nhập, phiên, hồ sơ, địa chỉ) · catalog (danh mục, môn, sản phẩm, phối màu, tồn kho) · cart ·
│   │       order (đơn, thanh toán, hoàn tiền, outbox) · payment (cổng VNPay) · review · favorite · notification · dashboard (tổng quan quản trị, xuất CSV) · audit (nhật ký thao tác) · health
│   ├── shared/
│   │   ├── http/                authenticate.ts (kèm requirePermission), error-handler.ts, request-id.ts, validate.ts, query.schema.ts…
│   │   ├── models/              money.ts, pricing.ts, shipping.ts, page.ts, role.ts, vietnam-day.ts…
│   │   ├── repositories/        transaction.repository.ts, user-lock.repository.ts
│   │   ├── services/            user-lock.service.ts
│   │   └── infra/               prisma.ts, logger.ts, app-error.ts, redis.ts, metrics.ts, tokens.ts, shutdown.ts…
│   └── generated/               Prisma Client do `prisma generate` sinh ra; không commit
└── tests/
    ├── unit/<module>/           *.test.ts: models và service có rẽ nhánh; shared/ cho phần dùng chung
    └── integration/<module>/    *.int.test.ts: Supertest + PostgreSQL thật; app/ cho test cả ứng dụng

apps/web/Dockerfile              Image Nginx: bản build của web cùng cấu hình ở infra/nginx (ADR-0014)
apps/web/src/                    theo Bulletproof React (ADR-0016); import `@/` trỏ vào src/
├── main.tsx                     AppProvider + RouterProvider
├── app/
│   ├── provider.tsx             QueryClient
│   ├── router.tsx               bảng route, tải riêng trang
│   ├── layouts/                 khung trang khách (header, mega menu, menu mobile, footer), khung trang tài khoản (menu trái), khung quản trị (kiểm quyền, menu)
│   └── routes/                  trang: home, not-found, products/, auth/, checkout/ (giỏ, thanh toán, đặt hàng thành công), account/ (đơn, địa chỉ, yêu thích), admin/
├── components/<nhóm>/          actions, forms, display, navigation, overlays, feedback (ADR-0017)
├── hooks/                       use-form-submit, use-focus-first-error, use-now
├── lib/                         api-client.ts (fetch, ApiError, tự refresh token), browser.ts
├── utils/                       format-vnd, format-date, labels, form-data, form-errors, url-params…
├── types/                       api.ts: kiểu mà nhiều tính năng cùng trả về (thẻ sản phẩm)
├── testing/                     render.tsx, setup.ts, mocks/ (server giả có giỏ, địa chỉ, đơn, quản trị)
└── features/                    mỗi tính năng: api/, components/, hooks/, stores/, utils/ (chỉ thư mục cần), index.ts
    ├── catalog/                 sản phẩm, danh mục, môn thể thao; bộ lọc, thẻ, băng chuyền, bộ ảnh, size
    ├── auth/                    phiên (use-session), form đăng nhập, đăng ký, menu tài khoản, RequireLogin
    ├── account/                 sổ địa chỉ
    ├── cart/                    giỏ, nút thêm vào giỏ, liên kết giỏ trên header, giỏ tạm khi chưa đăng nhập (stores/, localStorage, gộp khi tải giỏ lần đầu sau đăng nhập)
    ├── orders/                  đặt hàng, đơn của tôi, huỷ đơn, thanh toán online
    ├── favorites/               nút tim trên thẻ và trang chi tiết, danh sách đã lưu
    ├── reviews/                 phần đánh giá cuối trang chi tiết (tải riêng): điểm, số theo mức sao, danh sách nạp thêm từng trang; form viết, sửa, xoá đánh giá của mình (chỉ hiện khi đã nhận hàng)
    └── admin/                   sản phẩm, phối màu, tồn kho, đơn hàng, đánh giá (trang ở app/routes/admin/, tải riêng)

e2e/                             Playwright (07-test-plan mục 4.5)
├── run.ts                       dựng PostgreSQL (Testcontainers), API và web bản build, rồi gọi Playwright
├── support/                     config.ts (cổng, tài khoản seed), stack.ts (dựng và dừng môi trường)
└── tests/                       *.spec.ts: mỗi file một hành trình

compose.yaml                     hạ tầng cho máy dev (PostgreSQL, Redis, Mailpit, profile `obs`)
compose.prod.yaml                production trên VPS: image từ GHCR, migrate, API, worker, Nginx (INF-26)
infra/deploy/                    env.example (mẫu /opt/stride/.env), deploy.sh (chạy trên VPS mỗi lần deploy, INF-27)
infra/nginx/                     conf.d/ (dùng chung cho máy: TLS, gzip, chặn tên miền lạ), templates/ (Cloudflare, khối server của Stride)
infra/ci/                        image-smoke.sh chạy thử compose.prod.yaml với image vừa build (job `image`); compose.smoke.yaml đổi cổng, tên miền; trivy-scan.sh quét lỗ hổng image
infra/observability/             Prometheus (prometheus.yml cho máy dev, prometheus.prod.yml cho VPS) và Grafana (provisioning/, dashboards/) (NFR-13, INF-29), Tempo (tempo.yml) (ADR-0025)
```

Trong một tính năng, thư mục nói vai trò: `api/` có `*-api.ts` (gọi server, kiểu phản hồi) và `use-*.ts` (hook TanStack Query); `components/`; `hooks/` (hook không gọi API); `stores/`; `utils/` (đường dẫn, tham số, câu báo lỗi `*-errors.ts`). Test nằm cạnh file nó test. Import trong cùng thư mục dùng `./`, còn lại dùng `@/`.

Luật phụ thuộc (`.dependency-cruiser.cjs`), một chiều: dùng chung → `features/` → `app/`.
- `components/`, `hooks/`, `lib/`, `utils/` không import `features/`, `app/` hay `testing/`. Không tính năng nào import `app/`. Chỉ test import `testing/`.
- Tính năng khác, và `app/`, chỉ dùng một tính năng qua `index.ts` của nó (test ở `app/` được lấy kiểu bên trong).
- `router.tsx` tải riêng trang: trang khách sau đăng nhập, kể cả khung trang tài khoản, dùng `React.lazy` (header, footer hiện ngay, `Suspense` ở `SiteLayout`), trang quản trị dùng `lazy` của route. Phần ít khách mở của trang tải ngay cũng tải riêng: ngăn kéo menu điện thoại, bảng size, trang 404. `package.json` của web khai `sideEffects` (chỉ file CSS), nhờ vậy import qua `index.ts` của một tính năng không kéo cả tính năng đó vào JS tải ngay.
- `api/`, `stores/`, `utils/`, `hooks/`, `lib/` không import component (`.tsx`), trừ import chỉ lấy kiểu; `*-api.ts` không import hook.

**Phiên đăng nhập trên web** (WEB-06). Access token chỉ nằm trong một biến của `lib/api-client.ts`. Khi tải trang, `useSession` gọi `/auth/refresh` bằng cookie để lấy lại phiên. Request gặp 401 thì client refresh rồi thử lại một lần. Mọi lời gọi refresh dùng chung một promise, và được khoá giữa các tab bằng Web Locks, vì hai tab gửi cùng một cookie thì server coi là dùng lại token và thu hồi cả family. Dữ liệu riêng của người dùng nằm dưới khoá query `['me', …]`; `useSessionSync` (gắn một lần ở `AppProvider`) xoá chúng khi phiên đổi người hay hết, kể cả hết vì 401. Refresh lỗi vì server (5xx, mất mạng) không phải hết phiên: trang cần đăng nhập giữ nguyên và cho tải lại. Query chỉ thử lại một lần, và không thử lại lỗi 4xx (`retryTransient`).

**Giỏ hàng trên web** (WEB-08). Giỏ nằm ở server và được cache dưới `['me', 'cart']`. Giá và tổng luôn lấy từ phản hồi của API, giao diện không tự tính (BR-06). `PUT /cart/items/{skuId}` trả lại cả giỏ nên ghi thẳng vào cache; xoá dòng trả 204 nên tải lại giỏ. API đặt số lượng chứ không cộng dồn, nên nút "Thêm vào giỏ" gửi số đang có cộng 1.

**Tải trước trang chi tiết** (PERF-07). `index.html` nạp `public/early-product.js` (`async`, file riêng vì CSP chặn script inline). Ở `/san-pham/{slug}`, script này gọi `GET /api/v1/products/{slug}` ngay khi HTML về, song song với lúc tải JS chính, rồi chèn `<link rel="preload" as="image">` cho ảnh đầu của phối màu đang chọn (cùng cách chọn với trang: `mau` lạ hoặc thiếu thì lấy phối màu đầu). `api-client.ts` lấy lại response đó đúng một lần qua `window.strideEarly`, nên API không bị gọi hai lần; script hỏng hay chưa chạy kịp thì client tự gọi API như thường. Đổi cách trang chọn ảnh chính thì sửa cả script.

**Đặt hàng trên web** (WEB-10). Trang thanh toán sinh một `Idempotency-Key` (`crypto.randomUUID()`) khi mở và dùng nó cho mọi lần bấm "Đặt hàng" trên trang đó. Nhờ vậy, lỗi mạng rồi bấm lại vẫn chỉ ra một đơn. Gặp `PRICE_CHANGED`, `OUT_OF_STOCK` hay địa chỉ không còn, trang tải lại giỏ và sổ địa chỉ để khách thấy số mới rồi bấm lại. Các lỗi này không giữ key ở server, nên gửi lại cùng key vẫn được xử lý từ đầu.

Cách đặt tên hàm, kiểu, lỗi và component trong từng thư mục: [10. Quy ước code](10-quy-uoc-code.md).

**Tên file và thư mục luôn là `kebab-case`**, kể cả component React: file `product-card.tsx` export `ProductCard`. Hậu tố theo tầng ở API (`.routes.ts`, `.controller.ts`, `.service.ts`, `.repository.ts`, `.schema.ts`, `.job.ts`, `.queue.ts`) chỉ được dùng trong đúng thư mục của tầng đó. Cả hai quy tắc được `ls-lint` kiểm tra trên CI (INF-05).

## 4. Luồng chính: đặt hàng

Đây là luồng khó nhất và quan trọng nhất của hệ thống (NFR-02, NFR-03).

```mermaid
sequenceDiagram
    autonumber
    participant B as Trình duyệt
    participant R as routes + middlewares
    participant C as order.controller
    participant S as order-placement.service
    participant DB as PostgreSQL

    B->>R: POST /api/v1/orders<br/>Idempotency-Key: 7f3c…<br/>{ addressId, expectedTotal }
    R->>C: authenticate
    C->>C: Zod: header và body
    C->>S: placeOrder(userId, key, input)
    S->>DB: BEGIN; SELECT … FROM users FOR NO KEY UPDATE
    S->>DB: Tìm đơn theo (userId, key)
    alt Đã có đơn với key này
        DB-->>S: order
        S->>DB: COMMIT
        S-->>C: order (replay)
        C-->>B: 200 OK + đơn cũ
    else Chưa có
        S->>DB: Đọc giỏ, SKU, giá hiện tại
        S->>S: Tính tổng (models/pricing)<br/>so với expectedTotal
        loop Mỗi SKU, theo thứ tự id tăng dần
            S->>DB: UPDATE sku SET stock = stock - q, version = version + 1<br/>WHERE id = ? AND stock >= q
            DB-->>S: số dòng bị ảnh hưởng (0 hoặc 1)
        end
        alt Có SKU trả về 0 dòng
            S->>DB: ROLLBACK
            S-->>C: throw AppError(OUT_OF_STOCK)
            C-->>B: 409 problem+json
        else Đủ hàng
            S->>DB: INSERT order, order_items, status_history,<br/>outbox_events (và payments nếu ONLINE)<br/>DELETE cart_items
            S->>DB: COMMIT
            S-->>C: order
            C-->>B: 201 Created
        end
    end
```

Các điểm then chốt, giải thích ở [ADR-0005](adr/0005-chong-ban-qua-ton-kho.md):
- **Trừ kho có điều kiện** (`WHERE stock >= q`): database tự đảm bảo không âm, không cần đọc rồi mới ghi.
- **Khoá theo thứ tự id tăng dần** để hai đơn cùng chứa SKU A và B không chờ nhau mãi (deadlock, bài G0.15).
- **Khoá dòng user trước khi tra key**: các yêu cầu đặt hàng của cùng một khách chạy lần lượt, nên yêu cầu cùng key đến sau luôn thấy đơn yêu cầu trước đã ghi. Unique constraint `(user_id, idempotency_key)` trên `orders` là lớp chặn cuối: nếu vẫn vi phạm, service chạy lại transaction và lần sau rơi vào nhánh replay.

## 5. Vấn đề xuyên suốt

| Vấn đề | Cách làm | Chi tiết |
|---|---|---|
| Kiểm tra đầu vào | Controller gọi `parseInput(schema, …)` (Zod) cho `body`, `query`, `params`, `headers`; service nhận dữ liệu đã đúng kiểu | [05. API](05-api.md) |
| Lỗi | Service `throw new AppError(code, status, { detail, errors })`; `errorHandler` chuyển thành `application/problem+json`. Lỗi không lường trước → 500, log đầy đủ, không lộ stack. Express 5 tự chuyển lỗi của handler `async` tới `errorHandler`, nên không cần `asyncHandler` | [05. API, mục 3](05-api.md#3-phản-hồi-lỗi) |
| Xác thực | JWT access token ở header `Authorization: Bearer`; refresh token ở cookie `httpOnly` | [ADR-0007](adr/0007-xac-thuc-jwt-refresh-token.md), [06. Bảo mật](06-security.md) |
| Phân quyền | `requireStaff`, `requireStaffTwoFactor` cho nhánh `/admin`, `requirePermission` ở từng route; kiểm tra quyền sở hữu (đơn của ai) trong service | [06. Bảo mật](06-security.md) |
| Transaction | `prisma.$transaction(async (tx) => …)` **chỉ trong service**; service nhận `tx` khi cần gọi lồng | |
| Log | pino JSON, mỗi request một `requestId` (lấy từ header `X-Request-Id` hoặc tự sinh), trả lại trong header phản hồi | [08. Vận hành](08-operations.md) |
| Metrics | `shared/infra/metrics.ts` giữ registry của `prom-client`; middleware `http-metrics.ts` đo thời gian theo route mẫu, `errorHandler` đếm lỗi theo mã, service đặt hàng đếm đơn mới. API và worker mỗi bên mở `/metrics` ở cổng riêng, không qua app Express | [08. Vận hành](08-operations.md#metrics-nfr-13) |
| Cấu hình | `config.ts` đọc `process.env` qua Zod; thiếu biến bắt buộc thì không khởi động | 12-Factor (bài G6.03) |
| Thời gian | Lưu UTC (`timestamptz`); hiển thị theo `Asia/Ho_Chi_Minh` ở web | |

## 6. Khi cần lớn hơn

| Khi nào | Thay đổi | Phần không phải sửa |
|---|---|---|
| Máy có thêm nhân CPU | Đặt `API_INSTANCES` lớn hơn 1; giới hạn đồng thời đã dùng chung qua Redis | Code |
| Số tiến trình × pool gần `max_connections` | PgBouncer chế độ transaction (đã đo, chưa cần: [11](11-nhat-ky-hieu-nang.md)) | Truy vấn |
| Một module phải chạy riêng | Tách thành package hoặc dịch vụ theo ranh giới `index.ts` (ADR-0019) | Các module còn lại |
| Đổi cổng thanh toán | Thêm bản cài đặt của `PaymentGateway` (ADR-0024) | Luật đơn hàng |
