# 09. Lộ trình và backlog

| Trạng thái | Cập nhật |
|---|---|
| Đã duyệt | 2026-12-22 |

**Mốc hiện tại:** M2

Đổi dòng trên khi bắt đầu mốc mới. `pnpm trace` dựa vào nó để biết yêu cầu nào đã tới hạn phải có test.

## 1. Các mốc

Mỗi mốc kết thúc bằng một bản **chạy được, demo được**, kèm điều kiện hoàn thành kiểm tra được.

| Mốc | Nội dung | Điều kiện hoàn thành | Bài nên đọc trước |
|---|---|---|---|
| **M0** | Tài liệu, khung dự án, CI | Bộ docs v0.1 được duyệt; `pnpm dev` chạy được API và web; CI xanh với 1 test | G1.03, G2.04, G3.10, G6.03 |
| **M1** | Danh mục: API và giao diện | Lọc, sắp xếp, tìm kiếm, trang chi tiết chạy được với dữ liệu seed; TC-CAT-* đạt | G4.01, G4.04, G4.05, G3.07 |
| **M2** | Tài khoản | Đăng ký, đăng nhập, xoay vòng refresh token, rate limit; TC-SEC-03 → 06 đạt | G8.02, G8.04 |
| **M3** ⭐ | Giỏ hàng và đặt hàng | **NFR-02, NFR-03 đạt** (TC-ORD-04 → 06); TC-ORD-* đạt | G4.06, G4.07, G4.12, G0.15 |
| **M4** | Quản trị và trạng thái đơn | Hai luồng E2E đầu chạy được; TC-ST-* đạt. **→ Bản 1 hoàn chỉnh** | G3.05 (State), G8.03 |
| M4.5 | Trang chủ có hiệu ứng (lấy cảm hứng từ motionsites) | LCP ≤ 2,5 s (NFR-07); không làm chậm các trang khác | |
| M5 | Docker, CI/CD, staging | Gộp vào `main` thì tự deploy lên staging; E2E chạy trên staging | G6.01 → G6.04 |
| M6 | Thanh toán giả lập, email qua hàng đợi, metrics | Webhook gửi trùng hoặc trễ không làm sai trạng thái thanh toán | G4.11, G4.12, G7.02 → G7.04 |
| M7 | Hiệu năng, yêu thích, đánh giá | NFR-01 đạt trên staging với seed lớn | G4.10, G5.04 |
| M8 | Đợt ra mắt giới hạn (drop) | 1.000 người tranh 100 đôi: đúng 100 đơn, không lỗi 5xx | G9.04, G9.05 |
| M9 | Diễn tập sự cố, postmortem, portfolio | README có demo, sơ đồ, số liệu load test | G7.05, G10.01 |

## 2. Quy ước backlog

- **ID story:** `INF` hạ tầng, `CAT` danh mục, `AUTH` tài khoản, `CART` giỏ, `ORD` đơn, `ADM` quản trị, `WEB` giao diện chung.
- **Ước lượng:** story point theo dãy 1, 2, 3, 5, 8. Story 8 điểm thì phải tách nhỏ trước khi làm (bài G2.05).
- Mỗi story là **một issue và một PR**. Story chỉ chuyển sang *Done* khi đạt [Definition of Done](07-test-plan.md#7-definition-of-done-cho-mỗi-story).

## 3. Backlog M0

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-01 | Monorepo pnpm: `apps/api`, `apps/web`; lệnh `dev`, `build`, `test`, `typecheck`, `lint`, `format` ở thư mục gốc; TypeScript `strict` cho cả hai app; Prettier; rule oxlint (`.oxlintrc.json`); cấu hình VS Code | 3 | Chạy `pnpm dev` từ thư mục gốc thì lên cả hai app; `pnpm typecheck`, `pnpm lint`, `pnpm format:check` 0 lỗi; thêm `any` hoặc `console.log` → `pnpm lint` báo lỗi |
| INF-02 | Docker Compose PostgreSQL 17, có healthcheck; `.env.example` | 1 | `pnpm infra:up` đợi tới khi DB sẵn sàng; dữ liệu còn sau khi `infra:down` |
| INF-03 | Khung API: `createApp()`, `config.ts` (Zod, fail-fast), logger pino + `requestId`, `errorHandler` (problem+json), `/healthz`, `/readyz` | 3 | Thiếu `DATABASE_URL` → không khởi động, báo rõ; lỗi chưa bắt → 500 `INTERNAL_ERROR` có `requestId`; có integration test cho `/readyz` |
| INF-04 | Prisma: schema bản đầu cho danh mục (categories, sports, products, colorways, images, skus) + migration + SQL bổ sung (CHECK, GIN) | 3 | `pnpm db:migrate` từ DB trống chạy được; chèn `stock = -1` bị DB từ chối |
| INF-05 | Kiểm tra cấu trúc: quy tắc phụ thuộc giữa các tầng (`dependency-cruiser`) và tên, vị trí file (`ls-lint`) | 3 | Controller import `utils/prisma` → `pnpm boundaries` báo lỗi; file `ProductCard.tsx`, hoặc `foo.service.ts` nằm trong `controllers/` → `pnpm boundaries` báo lỗi |
| INF-06 | CI GitHub Actions: install → format → typecheck → lint → boundaries → test (có Postgres) → audit; kiểm tra tiêu đề PR; Dependabot | 3 | PR có test đỏ, hoặc tiêu đề PR không theo Conventional Commits, thì không gộp được (branch ruleset) |
| INF-07 | Script `pnpm trace`: liệt kê yêu cầu trong SRS chưa có test | 2 | In ra danh sách ID; mã thoát ≠ 0 nếu có ID P0 của mốc hiện tại bị thiếu |
| INF-08 | Khung web: React Router, TanStack Query, Tailwind, proxy `/api`, layout (header có mega menu rỗng, footer) | 2 | Trang chủ gọi `/api/v1/categories` qua proxy và hiện kết quả |
| INF-09 | Seed dữ liệu mẫu cố định (mục 7, [04. Database](04-database.md#7-dữ-liệu-mẫu-seed)) | 3 | `pnpm db:seed` chạy 2 lần liền vẫn cho cùng dữ liệu (idempotent) |
| INF-10 | Hook trước commit (`lefthook`: Prettier, oxlint, ls-lint trên file đã stage) | 1 | Commit một file sai định dạng hoặc sai tên → commit bị chặn |

## 4. Backlog M1

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| CAT-01 | `GET /categories`, `GET /sports` | 2 | Trả cây đúng thứ tự `position`; danh mục không có sản phẩm đang bán vẫn hiện |
| CAT-02 | Model `Money` + `pricing.effectivePrice()`, `discountPercent()` | 2 | Unit test: giá sale, làm tròn % xuống, không cho số âm hoặc số lẻ (BR-01, BR-02) |
| CAT-03 | `GET /products`: lọc theo giới tính, danh mục (kể cả con), môn, màu, khoảng giá, sale; phân trang | 5 | TC-CAT-02, 03, 06 đạt; `limit=100` → 400 |
| CAT-04 | `GET /products`: lọc theo size **còn hàng**, sắp xếp 4 kiểu, nhãn | 3 | TC-CAT-01 đạt; "nổi bật" xếp `featured_rank` NULL cuối cùng |
| CAT-05 | Tìm kiếm `q` không phân biệt dấu (`unaccent`) | 3 | TC-CAT-04 đạt; `EXPLAIN ANALYZE` với seed lớn được dán vào PR |
| CAT-06 | `GET /products/{slug}`: phối màu, ảnh, size kèm trạng thái kho | 3 | TC-CAT-05 đạt; slug không có → 404 |
| CAT-07 | `GET /products/facets` | 3 | Số lượng ở mỗi giá trị khớp với kết quả khi chọn giá trị đó |
| WEB-01 | Mega menu: giới tính → loại → nhóm con, có cột "Mua theo môn" | 3 | Dùng được bằng bàn phím; trên điện thoại thành menu trượt |
| WEB-02 | Trang danh sách: thanh bộ lọc, sắp xếp, lưới thẻ, phân trang; trạng thái lọc lưu trên URL | 5 | Mở lại URL thì ra đúng bộ lọc; nút Back của trình duyệt hoạt động đúng |
| WEB-03 | Trang chi tiết: thư viện ảnh, chọn phối màu (đổi URL), lưới size (hết hàng thì mờ), bảng size, nút "Thêm vào giỏ" (chưa hoạt động) | 5 | Đổi phối màu không tải lại trang; size hết hàng không chọn được |
| WEB-04 | Trang chủ bản tĩnh: banner, hàng mới, mua theo môn | 2 | |

**Tốc độ thực tế M1:** 36/36 điểm, 11 story, 14 PR (CAT-03, WEB-02 tách đôi vì quá 400 dòng; thêm tầng repository, ADR-0008). Không phải cắt CAT-07, WEB-04.

## 5. Backlog M2

Luật chi tiết: [06. Bảo mật, mục 3](06-security.md#3-xác-thực), [ADR-0007](adr/0007-xac-thuc-jwt-refresh-token.md). Bảng `users`, `refresh_tokens`, `addresses`: [04. Database](04-database.md).

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| AUTH-01 | Migration `users` (email `citext`), `refresh_tokens`, `addresses`; seed `admin@stride.local`, `customer@stride.local` | 2 | Email trùng khác hoa thường bị DB từ chối; seed chạy 2 lần vẫn cho cùng dữ liệu; mật khẩu seed lấy từ `.env` |
| AUTH-02 | `POST /auth/register`: argon2id, mật khẩu 8–72 ký tự, chặn 1.000 mật khẩu phổ biến, tự đăng nhập | 3 | TC-SEC-03 đạt (gửi kèm `role` → 400); email trùng → 409 `EMAIL_TAKEN` (FR-AUTH-01, 07) |
| AUTH-03 | `POST /auth/login`: access token JWT 15 phút + cookie `stride_rt` 7 ngày | 3 | Sai email hay sai mật khẩu đều 401 `INVALID_CREDENTIALS`, thời gian phản hồi tương đương (email không tồn tại vẫn băm một lần) (FR-AUTH-02, 03) |
| AUTH-04 | `POST /auth/refresh` xoay vòng token, phát hiện dùng lại; `POST /auth/logout` | 5 | TC-SEC-04 đạt; token đã thu hồi bị dùng lại → thu hồi cả family, 401 `TOKEN_REUSED`; `Origin` lạ → 403; logout xoá cookie (FR-AUTH-04, 05) |
| AUTH-05 | Middleware `authenticate`, `requireRole`; `GET /me` | 2 | Thiếu, sai hoặc hết hạn token → 401 `UNAUTHENTICATED`; `CUSTOMER` gọi route `ADMIN` → 403 |
| AUTH-06 | Rate limit: đăng nhập sai theo email + IP (bộ đếm trong PostgreSQL); giới hạn chung theo IP | 3 | TC-SEC-05 đạt (lần sai thứ 6 trong 15 phút → 429 kèm `Retry-After`) (NFR-05) |
| AUTH-07 | Kiểm tra log không chứa bí mật | 1 | TC-SEC-06 đạt: log của register, login, refresh không có mật khẩu, token, `Authorization`, cookie (NFR-04) |
| AUTH-08 | *(P1)* `GET, POST /me/addresses`, `PATCH, DELETE /me/addresses/{id}` | 3 | Tối đa 10 địa chỉ; đúng một địa chỉ mặc định; sửa địa chỉ của người khác → 404 (FR-AUTH-06) |
| WEB-05 | Trang đăng nhập, đăng ký: lỗi theo `code`, quay lại trang đang xem sau khi đăng nhập | 3 | Dùng được bằng bàn phím; lỗi gắn vào ô nhập (`aria-describedby`) |
| WEB-06 | API client giữ access token trong bộ nhớ, tự gọi `/auth/refresh` khi 401 rồi thử lại một lần; menu tài khoản trên header | 3 | Tải lại trang vẫn đăng nhập (nhờ cookie); nhiều request cùng gặp 401 chỉ gọi refresh một lần; không có token trong `localStorage` |
| WEB-07 | *(P1)* Trang sổ địa chỉ | 3 | Thêm, sửa, xoá, đặt mặc định; quá 10 địa chỉ thì báo lỗi rõ |

Tổng 31 điểm (25 điểm P0). Nếu M2 vượt 150% ước lượng thì dời AUTH-08 và WEB-07 (P1) sang M3, trước giỏ hàng.

**Đã chốt đầu M2** (AUTH-01):

- Refresh token đã thu hồi bị dùng lại thì thu hồi **cả family** (mọi token sinh ra từ cùng lần đăng nhập đó), không phải mọi phiên của người dùng: chỉ phiên trên thiết bị bị lộ mất, các thiết bị khác không bị đăng xuất. SRS FR-AUTH-04 đã sửa cho khớp 06-security và TC-SEC-04.
- ADR-0007: Chấp nhận.

Backlog M3–M4 được viết ở buổi lập kế hoạch cuối M2.

## 6. Rủi ro tiến độ

- M3 là mốc khó nhất. Dành **gấp rưỡi** thời gian so với ước lượng, và đọc G4.06, G4.07 trước khi bắt đầu.
- Nếu M1 vượt 150% ước lượng thì cắt CAT-07 (facets) và WEB-04 sang M4.
