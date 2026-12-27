# 09. Lộ trình và backlog

| Trạng thái | Cập nhật |
|---|---|
| Đã duyệt | 2026-12-23 |

**Mốc hiện tại:** M6

Đổi dòng trên khi bắt đầu mốc mới. `pnpm trace` dựa vào nó để biết yêu cầu nào đã tới hạn phải có test.

## 1. Các mốc

Mỗi mốc kết thúc bằng một bản **chạy được, demo được**, kèm điều kiện hoàn thành kiểm tra được.

Thứ tự M5 → M8 đổi ngày 2026-12-23: chủ dự án muốn làm xong tính năng rồi mới deploy một lần, nên Docker, CI/CD và deploy (trước là M5) dời về M8; các mốc sau lên một số. Cùng ngày, sau khi M5 xong, đổi lần hai: deploy lên làm M6 để đo hiệu năng trên VPS thật; hiệu năng, yêu thích, đánh giá thành M7, drop thành M8.

| Mốc | Nội dung | Điều kiện hoàn thành | Bài nên đọc trước |
|---|---|---|---|
| **M0** | Tài liệu, khung dự án, CI | Bộ docs v0.1 được duyệt; `pnpm dev` chạy được API và web; CI xanh với 1 test | G1.03, G2.04, G3.10, G6.03 |
| **M1** | Danh mục: API và giao diện | Lọc, sắp xếp, tìm kiếm, trang chi tiết chạy được với dữ liệu seed; TC-CAT-* đạt | G4.01, G4.04, G4.05, G3.07 |
| **M2** | Tài khoản | Đăng ký, đăng nhập, xoay vòng refresh token, rate limit; TC-SEC-03 → 06 đạt | G8.02, G8.04 |
| **M3** ⭐ | Giỏ hàng và đặt hàng | **NFR-02, NFR-03 đạt** (TC-ORD-04 → 06); TC-ORD-* đạt | G4.06, G4.07, G4.12, G0.15 |
| **M4** | Quản trị và trạng thái đơn | Hai luồng E2E đầu chạy được; TC-ST-* đạt. **→ Bản 1 hoàn chỉnh** | G3.05 (State), G8.03 |
| M4.5 | Trang chủ kiểu cửa hàng thể thao: banner, băng chuyền sản phẩm, ô danh mục; không dùng thư viện hiệu ứng | LCP ≤ 2,5 s ở trang chủ, danh sách, chi tiết, đo bằng job `perf` (NFR-07); chunk JS đầu ≤ 131 kB gzip; NFR-11 đạt | |
| M5 | Thanh toán online qua VNPay (sandbox), email qua hàng đợi, metrics | IPN gửi trùng hoặc trễ không làm sai trạng thái thanh toán (NFR-12); hành trình E2E thanh toán online đạt | G4.11, G4.12, G7.02 → G7.04 |
| M6 | Docker, CI/CD, deploy lên VPS | Gộp vào `main` thì tự deploy lên VPS; khách mua và trả bằng VNPay sandbox trên tên miền thật, nhận email thật; E2E chỉ đọc chạy trên bản đã deploy; backup khôi phục thử được | G6.01 → G6.04 |
| M7 | Hiệu năng (đo trên VPS tới giới hạn rồi thêm thành phần), yêu thích, đánh giá | NFR-01 đạt với seed lớn trên VPS; mỗi thành phần thêm vào có số đo trước và sau; yêu thích, đánh giá chạy được | G4.10, G5.04 |
| M8 | Đợt ra mắt giới hạn (drop) | 1.000 người tranh 100 đôi: đúng 100 đơn, không lỗi 5xx | G9.04, G9.05 |
| M9 | Diễn tập sự cố, postmortem, portfolio | README có demo, sơ đồ, số liệu load test | G7.05, G10.01 |

## 2. Quy ước backlog

- **ID story:** `INF` hạ tầng, `CAT` danh mục, `AUTH` tài khoản, `CART` giỏ, `ORD` đơn, `ADM` quản trị, `PAY` thanh toán online, `NTF` thông báo, `WEB` giao diện chung, `REF` dọn code theo [quy ước](10-quy-uoc-code.md).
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

**Tốc độ thực tế M2:** 31/31 điểm, 11 story, 11 PR, không phải dời story P1 nào. Ba PR vượt 400 dòng (AUTH-08, WEB-05, WEB-07), phần chênh chủ yếu là test. Thêm ngoài kế hoạch: bảng `rate_limits`, cấu hình `TRUST_PROXY` và `RATE_LIMIT_PER_MINUTE`, log `warn` cho sự kiện bảo mật, khoá refresh giữa các tab (Web Locks).

## 6. Backlog M3

Mốc khó nhất (⭐). Luật chi tiết: SRS mục 2 (BR-03 → BR-11) và 3.1 (máy trạng thái), [ADR-0005](adr/0005-chong-ban-qua-ton-kho.md) (chống bán quá tồn kho). Bảng `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`: [04. Database](04-database.md#33-giỏ-hàng). Test case: [07. Test plan](07-test-plan.md) TC-ORD-*, TC-ST-01 → 03, TC-SEC-01.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| CART-01 | Migration `carts`, `cart_items`; model tính giỏ (đơn giá hiện tại, trạng thái từng dòng, tạm tính, phí ship); `GET /cart` | 3 | Giá tính lại theo giá bán hiện tại; dòng hết hàng, không đủ hàng, ngừng bán được đánh dấu riêng; TC-ORD-09 đạt ở unit test (BR-07, phí ship lấy từ cấu hình) (FR-CART-01, 04) |
| CART-02 | `PUT /cart/items/{skuId}`, `DELETE /cart/items/{skuId}`, `DELETE /cart` | 3 | Số lượng ngoài 1–5 → 422 `INVALID_QUANTITY`; dòng thứ 21 → 422 `CART_FULL`, kể cả khi hai request thêm cùng lúc; quá tồn kho → 409 `INSUFFICIENT_STOCK` kèm số tối đa; SKU ngừng bán → 422 `ITEM_UNAVAILABLE`; `PUT` gửi lại cho cùng kết quả (FR-CART-02, 03, 05) |
| CART-03 | *(P1)* `POST /cart/merge`: gộp giỏ tạm từ trình duyệt | 3 | Cùng SKU thì cộng dồn nhưng không vượt 5 và không vượt 20 dòng; dòng không gộp được trả lý do (FR-CART-06). Làm sau khi chốt Q5 |
| ORD-01 | Migration `orders`, `order_items`, `order_status_history`; model mã đơn và máy trạng thái | 2 | Mã `STR-YYMMDD-XXXXXX` không có 0/O/1/I, ngày lấy từ tham số `now` (FR-ORD-06); TC-ST-01 đạt: unit test toàn bộ bảng chuyển trạng thái × 2 vai trò; các CHECK của 04-database |
| ORD-02 | `POST /orders`: một transaction trừ kho mọi dòng (sắp theo `sku.id`), chụp sản phẩm và địa chỉ, ghi lịch sử, xoá giỏ | 5 | TC-ORD-01, 02, 03, 05, 10 đạt; giỏ rỗng → 422 `CART_EMPTY`; có dòng ngừng bán → 422 `ITEM_UNAVAILABLE`; địa chỉ của người khác → 404 (FR-ORD-01 → 03, 05, 07, 11; BR-04 → 06, 11) |
| ORD-03 | `Idempotency-Key` cho `POST /orders` | 3 | TC-ORD-06, 07, 08 đạt (NFR-03); gửi lại cùng key trong 24 giờ → 200 cùng đơn; lỗi nghiệp vụ không giữ key, gửi lại thì chạy lại (FR-ORD-04) |
| ORD-04 | Test tranh chấp tồn kho `order-concurrency.int.test.ts` | 2 | TC-ORD-04 đạt 20/20 lần trên CI: 50 khách tranh 1 SKU còn 1 → đúng 1 đơn, 49 `OUT_OF_STOCK`, `stock = 0` (NFR-02); pool kết nối đủ cho 50 request |
| ORD-05 | `GET /orders` (mới nhất trước, phân trang), `GET /orders/{code}` kèm lịch sử trạng thái | 3 | TC-SEC-01 đạt: đơn của người khác → 404 (FR-ORD-08, 09); đơn chứa sản phẩm đã ẩn vẫn xem được (BR-13) |
| ORD-06 | `POST /orders/{code}/cancellation`: khách huỷ đơn `PENDING` | 3 | TC-ST-02, 03 đạt; trả kho trong cùng transaction với đổi trạng thái, `version` tăng (BR-08, BR-09, FR-ORD-10, 11); hai lần huỷ cùng lúc chỉ trả kho một lần |
| WEB-08 | Nút "Thêm vào giỏ" ở trang chi tiết; số lượng trong giỏ trên header | 3 | Chưa chọn size thì báo ngay; chưa đăng nhập thì sang đăng nhập rồi quay lại đúng sản phẩm, phối màu; lỗi `INSUFFICIENT_STOCK`, `CART_FULL` hiện rõ |
| WEB-09 | Trang giỏ hàng | 3 | Đổi số lượng 1–5, xoá dòng, xoá cả giỏ; cảnh báo từng dòng (hết hàng, không đủ, ngừng bán); tạm tính, phí ship, tổng khớp API |
| WEB-10 | Trang thanh toán và trang đặt hàng thành công | 5 | Chọn địa chỉ (mặc định chọn sẵn, thêm nhanh); một `Idempotency-Key` cho mỗi lần thanh toán, bấm lại hay mạng lỗi thì gửi lại cùng key; `PRICE_CHANGED` hiện tổng mới để khách xác nhận lại; `OUT_OF_STOCK` chỉ ra dòng thiếu |
| WEB-11 | Trang đơn của tôi và chi tiết đơn | 3 | Danh sách phân trang; chi tiết có lịch sử trạng thái; nút huỷ chỉ hiện khi `PENDING`, hỏi xác nhận |
| WEB-12 | *(P1)* Giỏ tạm khi chưa đăng nhập, gộp khi đăng nhập | 3 | Giỏ tạm giữ qua lần tải lại; đăng nhập xong gọi `/cart/merge` một lần rồi xoá giỏ tạm (US-12). Làm sau khi chốt Q5 |

Tổng 44 điểm (38 điểm P0). Thứ tự: CART-01 → CART-02 → ORD-01 → ORD-02 → ORD-03 → ORD-04 → ORD-05 → ORD-06, rồi WEB-08 → WEB-11; CART-03 và WEB-12 (P1) để cuối. Nếu M3 vượt 150% ước lượng thì dời CART-03 và WEB-12 sang M4.

**Tốc độ thực tế M3:** 38/44 điểm, gồm đủ 38/38 điểm P0.
- 12 story, 15 PR: 12 story, 1 backlog, 2 lần sắp xếp lại frontend.
- CART-03 và WEB-12 (P1, 6 điểm) chưa làm vì Q5 chưa chốt; dời sang M4.
- Sáu PR vượt 400 dòng (CART-01, ORD-01, ORD-02, WEB-08, WEB-10, WEB-11); phần chênh chủ yếu là test và migration.
- NFR-02 đạt 20/20 lần trên CI; NFR-03 đạt.
- Thêm ngoài kế hoạch:
  - khoá dòng user khi ghi giỏ và đặt hàng (`withUserLock`);
  - `DATABASE_POOL_SIZE` và thời gian chờ transaction;
  - khoá lạc quan khi huỷ đơn;
  - server giả dùng chung cho test web;
  - frontend chia theo tính năng (ADR-0009);
  - `pnpm trace` nhận tên test của `it.each` có đối số lồng ngoặc.

**Cần chốt trong M3:**

- Q5 (PRD): có làm giỏ tạm khi chưa đăng nhập ở bản 1 không. **Chưa chốt** khi kết thúc M3: CART-03, WEB-12 dời sang M4, vẫn chờ Q5.
- `Idempotency-Key`: **đã chốt**. Key gắn với đơn qua UNIQUE `(user_id, idempotency_key)` và không hết hạn, nên vẫn thoả "trong 24 giờ" của FR-ORD-04 mà không cần bảng hay job dọn key ([05. API](05-api.md) mục 4.5).

## 7. Backlog M4

Quản trị và trạng thái đơn; xong mốc này là **bản 1 hoàn chỉnh**. Luật chi tiết: SRS mục 3.1 (máy trạng thái), 4 (FR-ADM-01 → 07), BR-02, BR-09, BR-12, BR-13; [ADR-0005](adr/0005-chong-ban-qua-ton-kho.md) (`version` của SKU). Endpoint: [05. API](05-api.md) mục 4.6. Test case: [07. Test plan](07-test-plan.md) TC-ST-04 → 06, TC-SEC-02, E2E mục 4.5.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-11 | Playwright: môi trường E2E và hành trình 1 (mua hàng) | 5 | `pnpm e2e` chạy API và web bản build trên PostgreSQL riêng, seed trước mỗi lần chạy; job `e2e` trên CI chạy mỗi PR, lưu trace khi lỗi; hành trình 1 của mục 4.5 đạt |
| ADM-01 | Router `/admin` chỉ cho `ADMIN`; test TC-SEC-02 | 2 | Khách gọi mọi route `/admin/*` → 403 `FORBIDDEN`, chưa đăng nhập → 401; test đọc danh sách route từ router nên route thêm sau tự được kiểm (FR-AUTH-07) |
| ADM-02 | `GET, POST /admin/products`, `GET, PATCH /admin/products/{id}` | 5 | Danh sách có cả sản phẩm ẩn, phân trang, tìm theo tên hoặc slug; slug trùng → 409 `SLUG_TAKEN`; ẩn bằng `isActive = false`, không có endpoint xoá; sản phẩm ẩn biến khỏi trang khách nhưng đơn cũ vẫn xem được (FR-ADM-01, 02; BR-13) |
| ADM-03 | `POST /admin/products/{id}/colorways`, `PATCH /admin/colorways/{id}`, `POST /admin/colorways/{id}/skus` | 5 | Mã style trùng → 409 `STYLE_CODE_TAKEN`; `salePrice` sai BR-02 → 400; ảnh có `url`, `alt` bắt buộc, thứ tự theo vị trí trong mảng; size trùng trong cùng phối màu → 409 `SIZE_TAKEN`; đổi giá không đổi đơn cũ (FR-ADM-01, 02) |
| ADM-04 | `PUT /admin/skus/{id}/stock`, `GET /admin/skus/low-stock` | 3 | `version` cũ (người khác sửa hoặc có đơn vừa trừ kho) → 409 `VERSION_CONFLICT` kèm `stock`, `version` hiện tại; tồn âm → 400; danh sách sắp hết lấy tồn ≤ `threshold` (mặc định 3), ít nhất trước (FR-ADM-03, 04) |
| ADM-05 | `GET /admin/orders`, `GET /admin/orders/{code}` | 3 | Lọc theo trạng thái, khoảng ngày (theo giờ Việt Nam, có cả ngày `to`), `q` khớp mã đơn hoặc email khách; mới nhất trước, phân trang; chi tiết có thông tin khách, lịch sử và `allowedTransitions` để web không phải chép máy trạng thái (FR-ADM-05) |
| ADM-06 | `POST /admin/orders/{code}/transitions` `{ to, reason?, version }` | 5 | TC-ST-04, 05, 06 đạt; chuyển sai bảng 3.1 → 409 `INVALID_TRANSITION`; `version` cũ → 409 `VERSION_CONFLICT`; huỷ trả kho trong cùng transaction (BR-09); `DELIVERED` đặt `paymentStatus = PAID` (BR-12); dùng chung bước chuyển trạng thái với huỷ đơn của khách (FR-ADM-06, 07) |
| WEB-13 | Khung trang quản trị `/admin` | 2 | Tải riêng (lazy) nên bundle trang khách không lớn thêm; chưa đăng nhập → đăng nhập rồi quay lại; khách → trang 403; menu tài khoản có mục "Quản trị" chỉ khi là `ADMIN` |
| WEB-14 | Danh sách và form sản phẩm | 5 | Tìm, phân trang, nhãn "Đang ẩn"; form tạo và sửa, ẩn hoặc hiện; lỗi `SLUG_TAKEN` và lỗi kiểm tra hiện đúng ô |
| WEB-15 | Phối màu, ảnh, size và tồn kho; trang sắp hết hàng | 5 | Sửa giá và giá sale, danh sách ảnh (thêm, đổi thứ tự, alt), thêm size; sửa tồn từng size, `VERSION_CONFLICT` hiện giá trị mới để nhân viên nhập lại; tách đôi nếu quá 400 dòng |
| WEB-16 | Danh sách và chi tiết đơn cho nhân viên | 5 | Bộ lọc nằm trên URL; nút chuyển trạng thái lấy từ `allowedTransitions`; huỷ từ `CONFIRMED` phải nhập lý do; lỗi 409 thì tải lại đơn và báo rõ |
| INF-12 | E2E hành trình 2 (xử lý đơn) và 3 (huỷ đơn) | 3 | Hai hành trình của mục 4.5 đạt trên CI; **hành trình 1 và 2 đạt là điều kiện đóng mốc** |
| WEB-17 | Rà NFR-06, NFR-07 trên các trang khách | 3 | Lighthouse Accessibility ≥ 90 ở trang chủ, danh sách, chi tiết, giỏ, thanh toán; dùng được ở 360 px; mua hàng được chỉ bằng bàn phím; LCP trang chủ và danh sách ≤ 2,5 s ở chế độ 4G giả lập; ghi số đo vào PR |
| CART-03 | *(P1, từ M3)* `POST /cart/merge` | 3 | Như ở backlog M3. Làm sau khi chốt Q5 |
| WEB-12 | *(P1, từ M3)* Giỏ tạm khi chưa đăng nhập | 3 | Như ở backlog M3. Làm sau khi chốt Q5 |

Tổng 57 điểm (51 điểm P0). Thứ tự: INF-11 trước, để có test trình duyệt thật cho luồng mua hàng ngay từ đầu mốc; rồi ADM-01 → ADM-06, WEB-13 → WEB-16, INF-12, WEB-17; CART-03 và WEB-12 để cuối. M3 làm được 38 điểm, nên nếu M4 vượt 150% ước lượng thì dời phần NFR-07 của WEB-17 sang M4.5 (mốc đó đã lấy LCP làm điều kiện), hành trình 3 của INF-12 sang M5, CART-03 và WEB-12 sang M5.

**Tốc độ thực tế M4:** 51/57 điểm, gồm đủ 51/51 điểm P0. Đây là **bản 1 hoàn chỉnh**.
- 13 story, 15 PR: 13 story (ADM-01 gộp với ADM-02; WEB-15, WEB-16 mỗi story tách 2 PR), 1 backlog.
- CART-03 và WEB-12 (P1, 6 điểm) chưa làm vì Q5 chưa chốt; dời sang M5.
- Ba hành trình E2E đạt trên CI; job `e2e` chặn gộp PR từ INF-11. Thêm một spec NFR-06: mua hàng chỉ bằng bàn phím, không cuộn ngang ở 360 px.
- Sáu PR vượt 400 dòng: INF-11, ADM-02, ADM-03, WEB-14, và cả hai PR của WEB-15. Phần chênh chủ yếu là test và server giả cho test web. Từ WEB-16 tách PR ngay khi diff vượt ngưỡng.
- NFR-06, NFR-07 đo bằng Lighthouse (số liệu trong PR của WEB-17): Accessibility 100 ở năm trang khách; LCP trang chủ 1,5–2,1 s, trang danh sách 2,2–2,3 s. Trang chi tiết có LCP 2,5–2,7 s và CLS 0,10; để lại cho M4.5.
- Thêm ngoài kế hoạch:
  - bảng size dùng chung giữa `models/size.ts` và seed;
  - `TextField` lấy id bằng `useId` (hai form cùng trang có ô trùng tên thì nhãn trỏ nhầm ô);
  - `features/orders/index.ts` cho trang quản trị dùng lại component đơn hàng;
  - bộ lọc trang danh sách gập lại ở màn hẹp (CLS 0,72 → 0);
  - sửa lỗi bước chuyển trạng thái cuối mất câu báo; lỗi này do E2E hành trình 2 tìm ra.

**Cần chốt trong M4:**

- Q5 (PRD): có làm giỏ tạm khi chưa đăng nhập ở bản 1 không. **Chưa chốt** khi kết thúc M4: CART-03, WEB-12 dời sang M5, vẫn chờ Q5.
- Môi trường E2E: **đã chốt**. Ở M4, `e2e/run.ts` dựng PostgreSQL mới bằng Testcontainers, chạy API và web bản build; Docker Compose cho cả hệ thống làm ở M5 cùng staging ([07. Test plan](07-test-plan.md) mục 1).
- Ảnh sản phẩm: **đã chốt**. Bản 1 nhập URL và alt, chưa có upload; upload lên kho file xét lại ở M5.
- Ngừng bán một size: **đã chốt**. SKU không có cờ ẩn, đặt tồn về 0 là đủ. Size đã có trong đơn không xoá được (FR-ADM-01).
- Mã lỗi mới `SLUG_TAKEN`, `STYLE_CODE_TAKEN`, `SIZE_TAKEN` (409): **đã chốt**, thêm vào [05. API](05-api.md) mục 3 trong ADM-02, ADM-03.

## 8. Backlog M4.5

Trang chủ theo bố cục quen thuộc của các cửa hàng đồ thể thao lớn: banner lớn, các băng chuyền sản phẩm cuộn ngang, ô dẫn vào nhóm hàng. Thiết kế là của Stride, không chép trang nào. **Không có hiệu ứng trang trí**: chỉ dùng chuyển động nhỏ bằng CSS (rê chuột, cuộn băng chuyền), không dùng thư viện ([ADR-0010](adr/0010-khong-dung-thu-vien-hieu-ung.md)). Luật: SRS NFR-07 (LCP, CLS; thêm trang chi tiết), NFR-11 (chuyển động và tiếp cận).

Đo hiện tại (cuối M4): chunk JS đầu 127,7 kB gzip, chứa cả trang chủ; LCP trang chủ 1,5–2,1 s, danh sách 2,2–2,3 s, chi tiết 2,5–2,7 s (CLS 0,10).

Số đo nền của job `perf` (INF-13, trung vị 3 lần trên máy dev): LCP trang chủ 2,39 s, danh sách 2,11 s, chi tiết 2,61 s; CLS trang chủ 0,355 (phần hàng mới hiện ra sau khi tải và đẩy các phần dưới xuống), danh sách 0,128 và chi tiết 0,102 (footer nằm trong màn hình lúc đang tải, rồi bị nội dung đẩy xuống). Lần đo tay ở WEB-17 không thấy CLS của footer. WEB-18 sửa footer, WEB-20 sửa trang chủ.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-13 | Job `perf`: Lighthouse và ngân sách bundle trên CI | 3 | `pnpm perf` dựng môi trường như `pnpm e2e`, chạy Lighthouse (mobile, 4G giả lập) 3 lần mỗi trang ở trang chủ, danh sách, chi tiết, lấy trung vị; lỗi khi LCP > 2,5 s hoặc CLS > 0,1; lưu báo cáo HTML làm artifact; `pnpm size` lỗi khi chunk đầu vượt 131 kB gzip, chạy trong job `check`. Ghi số đo nền vào PR |
| WEB-18 | Trang chi tiết: LCP ≤ 2,5 s, CLS ≤ 0,1 | 3 | Tìm nguyên nhân trong báo cáo Lighthouse và ghi vào PR; ảnh chính có kích thước giữ chỗ và `fetchpriority="high"`; khung trang giữ chỗ khi đang tải dữ liệu; job `perf` đạt cho trang chi tiết |
| WEB-19 | Banner trang chủ và thanh thông báo | 3 | Thanh mỏng trên cùng nêu điều cửa hàng cam kết (COD, huỷ khi đơn còn chờ xác nhận); banner lớn có tiêu đề, mô tả, hai nút (hàng mới, mua theo giới tính), có chỗ cho ảnh sau này nhưng hiện dùng nền màu; banner phụ cho hàng sale; dùng tốt ở 360 px; LCP trang chủ không tăng quá 0,2 s so với số đo nền |
| WEB-20 | Băng chuyền sản phẩm | 5 | Component `ProductRail` cuộn ngang (`scroll-snap`), có nút trước, sau (ẩn hoặc tắt khi tới đầu, cuối), vuốt được trên điện thoại, cuộn được bằng bàn phím; ba băng chuyền: hàng mới, nổi bật, đang sale, mỗi cái 12 sản phẩm và link "Xem tất cả" tới trang danh sách đúng bộ lọc; khung giữ chỗ khi đang tải nên CLS = 0; API lỗi thì ẩn băng chuyền đó, phần còn lại vẫn hiện |
| WEB-21 | Ô danh mục trên trang chủ | 3 | Ba ô lớn theo giới tính, các ô theo loại hàng cấp 1 (từ cây danh mục) và theo môn; mỗi ô là một link cả ô, có tên đọc được bởi trình đọc màn hình; ảnh nhỏ khi rê chuột chỉ ở `motion-safe` |
| INF-14 | E2E trang chủ: NFR-11 và link | 2 | `home.spec.ts`: với `reducedMotion: 'reduce'` không phần tử nào có `transition` hay cuộn mượt; trang chủ không có nội dung tự chạy (chờ 6 s, vị trí cuộn băng chuyền không đổi); mọi link trên trang chủ mở trang danh sách có ít nhất một sản phẩm; Accessibility trang chủ vẫn 100 |

Tổng 19 điểm, đều P0. Thứ tự: INF-13 trước để có số đo nền; rồi WEB-18 (cho job `perf` xanh sớm), WEB-19, WEB-20, WEB-21, INF-14. M4 làm được 51 điểm, nên mốc này nhỏ.

**Tốc độ thực tế M4.5:** 19/19 điểm.
- 6 story, 7 PR: 6 story, 1 backlog. Không PR nào vượt 400 dòng (lớn nhất 232 dòng, không tính lockfile).
- Số đo cuối của job `perf` trên CI (trung vị 3 lần, mobile, 4G giả lập):

  | Trang | LCP | CLS | Accessibility |
  |---|---|---|---|
  | Trang chủ | 0,82 s | 0,001 | 100 |
  | Danh sách | 2,21 s | 0,001 | 100 |
  | Chi tiết | 2,47 s | 0,001 | 100 |

  JS tải ngay: 127,9 kB gzip, ngân sách 131 kB.
- Trang chi tiết còn sát ngưỡng 2,5 s. Phần còn lại chủ yếu là JS tải ngay và việc chỉ gọi được API sau khi JS chạy; xem lại ở M7 (hiệu năng).
- Job `perf` tìm ra hai lỗi CLS mà lần đo tay ở WEB-17 không thấy: footer trong màn hình lúc đang tải, và phần hàng mới hiện ra muộn. E2E trang chủ tìm ra menu điện thoại chưa theo quy ước `motion-safe` của ADR-0010.
- Đã thử rồi bỏ: tải lười các trang giỏ, thanh toán, tài khoản. Chỉ bớt 6 kB gzip, nhưng mở thẳng các trang đó thì thấy trang trắng tới khi tải xong chunk, và 22 test phải sửa.
- Job `perf` chưa vào ruleset: tới cuối M4.5 mới xanh 3 lần liên tiếp, cần 10.

**Không làm ở M4.5:** banner tự xoay vòng (khách không kịp đọc, phải có nút dừng theo WCAG 2.2.2), parallax, chữ chạy, cuộn mượt kiểu Lenis, chuyển cảnh giữa các trang, video nền.

**Đã chốt khi duyệt backlog:**

- Không dùng thư viện hiệu ứng; bỏ dòng Motion trong ADR-0001 ([ADR-0010](adr/0010-khong-dung-thu-vien-hieu-ung.md)).
- Ảnh trang chủ: banner dùng chữ và nền màu, các ô và băng chuyền dùng ảnh sản phẩm từ API; ảnh banner thật (tự host, có giấy phép) để sau. Lý do: không có ảnh lớn ở banner thì LCP là khối chữ, dễ giữ dưới 2,5 s, và không lo bản quyền.
- Job `perf` chạy trên mọi PR nhưng chưa bắt buộc; chỉ bắt buộc khi 10 lần chạy liên tiếp có trung vị LCP lệch nhau dưới 0,3 s. Lý do: Lighthouse trên máy CI dao động, một check đỏ ngẫu nhiên sẽ chặn PR không liên quan.
- Ngân sách chunk đầu: 131 kB gzip (127,7 kB hiện tại + 3 kB). Tăng ngân sách thì sửa con số trong cùng PR và ghi lý do. Nâng lên 140 kB ngày 2026-12-24 cho bộ component Studio (ADR-0017); LCP vẫn đo bằng job `perf`.
- Thanh thông báo chưa ghi mức miễn phí giao hàng: con số nằm trong cấu hình API (BR-07), web không chép lại. Cần thì thêm endpoint cấu hình công khai ở mốc sau.
- Q5 (giỏ tạm khi chưa đăng nhập): vẫn để ở M5.

## 9. Backlog M5

Thanh toán online qua VNPay sandbox, email qua hàng đợi, metrics. Chưa deploy: mọi thứ chạy trên máy và trên CI (deploy ở M8). Luật chi tiết: SRS BR-14 → 18, mục 3.2 (máy trạng thái thanh toán), FR-PAY-01 → 07, FR-NTF-01 → 04, NFR-12, NFR-13, FR-CART-06. Hai ADR mới viết trong story đầu tiên dùng tới: ADR-0011 (outbox và hàng đợi), ADR-0013 (VNPay sandbox, thay ADR-0012 cổng giả lập).

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-15 | Redis và Mailpit trong Docker Compose; tiến trình worker; ADR-0011 | 3 | `pnpm infra:up` chạy thêm Redis và Mailpit (hộp thư giả, xem email ở `:8025`); `pnpm dev` chạy cả worker; integration test có Redis bằng Testcontainers; biến môi trường mới qua `config.ts`; ADR-0011 so sánh outbox + BullMQ/Redis với hàng đợi trong PostgreSQL (pg-boss) |
| NTF-01 | Bảng outbox; ghi sự kiện trong cùng transaction | 3 | Đặt hàng, chuyển trạng thái, huỷ (của khách, của nhân viên, của hệ thống) đều ghi đúng một sự kiện trong cùng transaction; transaction rollback thì không có sự kiện; relay chuyển sự kiện sang hàng đợi rồi đánh dấu đã chuyển, chạy lại không chuyển trùng (FR-NTF-01) |
| NTF-02 | Worker gửi email | 5 | Mẫu email tiếng Việt (text và HTML) cho 5 sự kiện của đơn trong FR-NTF-02 (email thanh toán thành công làm ở PAY-03, cùng sự kiện thanh toán), dữ liệu khách nhập được escape trong HTML; `jobId` là id của sự kiện nên chạy lại không gửi trùng; lỗi SMTP thì thử lại với thời gian chờ tăng dần, sau 5 lần vào hàng lỗi và log `error`; tắt Redis hoặc Mailpit thì đặt hàng vẫn thành công (FR-NTF-02 → 04) |
| PAY-01 | `paymentMethod = ONLINE`: bảng `payments`, giao dịch `PENDING`, `paymentUrl` | 5 | `POST /orders` với `ONLINE` tạo đơn và giao dịch trong cùng transaction, trả `paymentUrl`; số tiền bằng `total`; nhân viên xác nhận đơn `ONLINE` chưa trả → 409 `ORDER_NOT_PAID` (BR-18); `allowedTransitions` không có `CONFIRMED` khi chưa trả (FR-PAY-01) |
| PAY-02 | `paymentUrl` theo VNPay sandbox; ADR-0013 | 3 | `paymentUrl` theo VNPay 2.1.0: `vnp_Amount` = `total` × 100, `vnp_TxnRef` là mã giao dịch, `vnp_CreateDate` và `vnp_ExpireDate` giờ Việt Nam (BR-14), `vnp_IpAddr` của khách, ký HMAC-SHA512; cấu hình `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_PAYMENT_URL`, `VNPAY_API_URL`; runbook chạy thử sandbox trong 08 (đăng ký, tunnel cho IPN, thẻ test) |
| PAY-03 | `GET /payments/vnpay/ipn` | 5 | TC-PAY-*: sai `vnp_SecureHash` → `RspCode 97`, không đổi gì; không có giao dịch → `01`; IPN trùng xử lý một lần, các lần sau `02`; chuyển theo mục 3.2, bỏ qua chuyển ✗; số tiền lệch → `04`, không ghi nhận (BR-16); tiền về sau khi huỷ → `PAID`, đơn vẫn `CANCELLED` (BR-17); ghi sự kiện thanh toán vào outbox và gửi email thanh toán thành công (FR-NTF-02); **NFR-12 đạt 20/20 lần trên CI** (FR-PAY-02 → 04) |
| PAY-04 | Huỷ đơn quá hạn và đối soát | 5 | Job mỗi phút huỷ đơn `ONLINE` chưa trả quá 15 phút, trả kho, ghi lịch sử "Quá hạn thanh toán", giao dịch `PENDING` thành `EXPIRED`; hai worker chạy cùng lúc không huỷ trùng; giao dịch `PENDING` quá 5 phút thì tra cứu bằng `querydr` của VNPay và áp dụng như IPN; thời gian truyền vào qua `now` (FR-PAY-06, 07; BR-14) |
| PAY-05 | `POST /orders/{code}/payments`: thanh toán lại | 2 | Đơn còn hạn, chưa trả → giao dịch cũ `EXPIRED`, giao dịch mới `PENDING`, trả `paymentUrl` mới; đơn đã trả, đã huỷ, COD → 409 `PAYMENT_NOT_ALLOWED`; đơn của người khác → 404 (FR-PAY-05) |
| WEB-22 | Thanh toán online trên web | 5 | Trang thanh toán chọn COD hoặc online; online thì chuyển sang VNPay; trang quay về hỏi lại trạng thái đơn (tối đa 60 giây) chứ không tin các tham số `vnp_*` trên URL (BR-15); lỗi hoặc hết thời gian chờ thì có nút thanh toán lại; đơn của tôi hiện trạng thái thanh toán và thời hạn còn lại |
| WEB-23 | Thanh toán trong trang quản trị | 2 | Danh sách và chi tiết đơn có phương thức, trạng thái thanh toán; bộ lọc "Cần hoàn tiền" (đơn `CANCELLED` đã trả, BR-17); nút xác nhận không hiện khi đơn online chưa trả |
| INF-16 | Metrics: `/metrics`, Prometheus, Grafana | 3 | NFR-13 đạt; metrics nằm ở cổng riêng (`METRICS_PORT`), không đi qua cổng của API; Docker Compose profile `obs` chạy Prometheus và Grafana với dashboard có sẵn trong repo; nhãn route là mẫu (`/orders/:code`) chứ không phải URL thật, để số chuỗi metrics không tăng vô hạn |
| INF-17 | Runbook | 1 | Ba runbook trong 08: "Database đầy kết nối", "Phát hiện tồn kho âm", "Hàng đợi email bị nghẽn"; mỗi cái ghi dấu hiệu (metrics, log), cách kiểm tra, cách xử lý |
| INF-18 | gitleaks trên CI | 1 | Chạy trên mỗi PR; lần đầu quét cả lịch sử repo, ghi kết quả vào PR (NFR-10) |
| INF-19 | E2E hành trình 4: thanh toán online | 3 | Môi trường E2E dựng thêm Redis, Mailpit; khách đặt đơn online → `paymentUrl` trỏ tới VNPay, đủ tham số và chữ ký → test gửi IPN ký bằng khoá test thay VNPay → quay về thấy "Đã thanh toán" → Mailpit có email đặt hàng và email thanh toán; CI không gọi sandbox thật; **điều kiện đóng mốc** |
| INF-20 | *(P1)* Mutation testing (Stryker) trên `models/` | 2 | Chạy hằng tuần, không chặn PR; điểm ≥ 70% ([07. Test plan](07-test-plan.md) mục 5); ghi điểm đầu tiên vào PR |
| CART-03 | *(P1, từ M3)* `POST /cart/merge` | 3 | Như ở backlog M3 (Q5 đã chốt: làm) |
| WEB-12 | *(P1, từ M3)* Giỏ tạm khi chưa đăng nhập | 3 | Như ở backlog M3 |

**Dọn code theo quy ước (REF).** Chủ dự án quyết định ngày 2026-12-23: viết [10. Quy ước code](10-quy-uoc-code.md) rồi đưa toàn bộ code về quy ước trước khi viết tiếp tính năng M5. Các story này không thêm tính năng; hành vi giữ nguyên, trừ dạng phản hồi API ở REF-03 (sửa web cùng PR, được phép trước M8 theo [05. API](05-api.md) mục 1). Mọi test cũ vẫn xanh.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| REF-01 | Tài liệu quy ước và công cụ kiểm tra | 2 | `docs/10-quy-uoc-code.md`; `tsconfig.base.json` dùng chung, có `exactOptionalPropertyTypes`; Prettier sắp import; oxlint thêm `import/no-duplicates`, nhóm `suspicious`, `perf`; `catalog:` của pnpm; `pnpm trace` liệt kê test chưa có mã |
| REF-02 | Lỗi ở API | 3 | `AppError` tự lấy status theo mã; helper `notFound`, `fieldError`; vi phạm unique chỉ bắt ở `rethrowUniqueViolation`; `detail` là câu hoàn chỉnh có dấu chấm; không hàm nào trả `null` để báo lỗi |
| REF-03 | Dạng phản hồi API | 3 | Danh sách là `{ data[, meta] }`, một tài nguyên là object trần, ở mọi endpoint; web, e2e và 05-api sửa cùng PR |
| REF-04 | Repository | 3 | Mọi hàm `async`, `db: Db = prisma`; tên theo 10 mục 2.1; truy vấn tồn kho ở `sku.repository.ts`; phân trang qua `pageWindow`; kiểu miền (`Role`, múi giờ, BR-02) khai một lần ở `models/` |
| REF-05 | Service và controller | 5 | Service đơn hàng chia theo use case; tên theo 10 mục 2.1; controller gọi service qua namespace; quá 2 tham số thì gom object; `now` chỉ tạo ở controller, job |
| REF-06 | Web: dữ liệu và điều hướng | 3 | Chỉ `apiRequest`, `Paged<T>`; query key factory `<x>Keys`; route `RequireLogin` thay cho 6 đoạn chặn chưa đăng nhập; `messageFor`, `readPage`, `loginPath` |
| REF-07 | Web: giao diện dùng chung | 5 | `shared/ui/` có `Button` (bo góc), `TextField`, `Select`, `FormAlert`, `Tag`, `DataTable`, `LoadingMessage`, `NoticeText`; form dùng `readText`, `useFormSubmit`, `useFocusFirstError`; giao diện nhìn không đổi trừ nút bo góc |
| REF-08 | Web: dọn tên và trang | 3 | Không còn hai thứ trùng tên; mỗi `.tsx` một component; trang nào cũng có `<title>`; một trang chi tiết đơn dùng chung cho khách và quản trị; không còn code chết |
| REF-09 | Test và seed | 3 | Mọi test có mã ở đầu tên, `pnpm trace` chặn khi thiếu; factory một tham số; seed dùng kiểu của `models/` |
| REF-10 | Dọn API lần hai | 2 | Giao thức VNPay tách khỏi luật thanh toán (`models/vnpay.ts`, `models/payment.ts`); phí giao hàng, cấu hình VNPay, tắt êm mỗi thứ khai một chỗ; không hàm nào ở `services/` quá 40 dòng; hành vi và test giữ nguyên |

Tổng 54 điểm (46 điểm P0), chưa tính 32 điểm REF. Thứ tự: INF-15 → NTF-01 → REF-01 → REF-09 → NTF-02 (email cho luồng COD có sẵn), rồi PAY-01 → PAY-05, WEB-22, WEB-23, INF-16 → INF-19; các story P1 để cuối. M4 làm được 51 điểm, nên mốc này ở mức trên. Nếu vượt 150% ước lượng thì dời INF-20 sang M6; CART-03 và WEB-12 giữ lại vì Q5 đã chốt làm.

**Tốc độ thực tế M5:** 54/54 điểm (46/46 P0), cộng 30/30 điểm REF.
- 17 story và 9 story REF, 33 PR: 25 PR story (NTF-01, NTF-02, PAY-01, PAY-03, PAY-04, WEB-22, INF-16 tách thành 2–3 PR để mỗi PR dưới 400 dòng), 5 PR REF, 1 backlog, 2 ADR (ADR-0012 cổng giả lập, bị ADR-0013 VNPay thay trước khi viết code cổng).
- NFR-12 đạt 20/20 vòng trong một lần chạy; bỏ `FOR UPDATE` thì test đỏ. INF-19 (E2E thanh toán online) đạt; bỏ bước gửi IPN thì đỏ, vì trang không tin tham số trên URL quay về (BR-15).
- Mutation testing lần đầu: 76,84% trên `models/`; thấp nhất là `payment.ts` (54%). gitleaks quét 109 commit, chỉ thấy hai giá trị mẫu của test.
- Lỗi tìm ra trong mốc: thanh toán lại song song bị deadlock (khoảng 1/3 số lần chạy) vì hai luồng khoá đơn và giao dịch theo thứ tự ngược nhau; sửa bằng luật "khoá đơn trước, giao dịch sau" cho mọi luồng.
- Thêm ngoài kế hoạch: repo chuyển sang công khai vì GitHub Actions của repo riêng tư bị chặn; `prom-client` bị đánh dấu deprecated ngay sau khi dùng (gói thay là `@prometheus-io/client`).
- Job `perf` chưa vào ruleset: LCP trang chi tiết dao động 2,50 → 2,52 s quanh ngưỡng 2,5 s, nên có lần đỏ.

**Đã chốt khi lập backlog (2026-12-23):**

- Deploy dời về M8: chủ dự án đã có VPS, domain và Cloudflare, và muốn làm xong tính năng rồi deploy một lần. Thứ tự mốc mới ở mục 1.
- Q5: **làm** giỏ tạm khi chưa đăng nhập, ở cuối M5.
- Upload ảnh sản phẩm: **bản 2** ([01. PRD](01-prd.md) mục 3).

**Cần chốt trong M5:**

- Hàng đợi (ADR-0011). Đề xuất: **outbox trong PostgreSQL + BullMQ trên Redis**, như đã tính ở [03. Kiến trúc](03-architecture.md) mục 6. Lý do: Redis còn dùng cho cache ở M6 và hàng đợi vào cửa ở M7. Phương án khác là pg-boss (hàng đợi ngay trong PostgreSQL, không cần outbox riêng), ít hạ tầng hơn nhưng phải đổi lại khi M7 cần Redis.
- Cổng thanh toán: **VNPay sandbox** ([ADR-0013](adr/0013-vnpay-sandbox.md)). Chủ dự án chọn ngày 2026-12-23, sau khi so với PayOS và với cổng tự viết (ADR-0012, bị thay thế trước khi viết code cổng). Chủ dự án tự đăng ký sandbox và giữ khoá trong `.env`.
- Mã lỗi mới: `ORDER_NOT_PAID` (409, PAY-01), `PAYMENT_NOT_ALLOWED` (409, PAY-05), thêm vào [05. API](05-api.md) mục 3. IPN không dùng mã lỗi của API mà trả `RspCode` của VNPay (ADR-0013).
- Email chỉ gửi tới Mailpit (hộp thư giả) cho tới M8; gửi thật thì chọn nhà cung cấp SMTP lúc deploy.
- Job `perf` vào ruleset: tiếp tục đếm. Xanh 4 lần liên tiếp tính tới cuối M4.5 (#144 → #149); đủ 10 lần và trung vị LCP lệch nhau dưới 0,3 s thì thêm vào ruleset.

## 10. Backlog M6

Docker, CI/CD, deploy lên VPS. Thứ tự mốc đổi lần hai ngày 2026-12-23: chủ dự án muốn có bản chạy thật trên VPS trước, rồi đo hiệu năng ngay trên VPS đó (M7) thay vì trên máy dev. PERF-01 đã làm trên máy dev (#212) rồi hoàn tác (#213) vì đổi thứ tự. ADR mới viết trong story đầu tiên: ADR-0014 (kiến trúc deploy, ghi các lựa chọn đã chốt ở cuối mục này).

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-24 | Image Docker cho API và worker; ADR-0014 | 3 | Dockerfile nhiều tầng: tầng build cài dependency, chạy `prisma generate` và `tsc`; tầng chạy chỉ có `dist/`, dependency production và Prisma CLI để chạy `migrate deploy`; chạy bằng user không phải root; một image cho hai lệnh (`node dist/server.js`, `node dist/worker.js`); `HEALTHCHECK` gọi `/healthz`; `.dockerignore` loại `.env`, `node_modules`, test; CI build image trên mỗi PR |
| INF-25 | Nginx: web tĩnh và reverse proxy | 3 | Image Nginx chứa bản build của web; `/api/` chuyển sang API, còn lại trả file tĩnh, đường dẫn không có file thì trả `index.html`; file có hash trong tên cache một năm (`immutable`), `index.html` `no-cache`; gzip; giới hạn kích thước body; TLS bằng chứng chỉ Cloudflare Origin CA, HTTP chuyển sang HTTPS; chỉ nhận kết nối từ dải IP của Cloudflare, IP khách lấy từ `CF-Connecting-IP`, `TRUST_PROXY=1` nên `req.ip` và rate limit đúng; `/metrics` không ra ngoài; CI chạy `nginx -t` và một smoke test qua Nginx |
| INF-26 | Docker Compose production và dựng VPS | 5 | `compose.prod.yaml`: PostgreSQL, Redis, migrate, API, worker, Nginx, image lấy từ GHCR theo tag; gộp vào `main` thì build và đẩy image lên GHCR với tag là SHA của commit (để VPS có image mà kéo); PostgreSQL và Redis không mở cổng ra ngoài; giới hạn RAM từng container theo cấu hình VPS; log Docker xoay vòng; secret ở `/opt/stride/.env` quyền 600, không vào repo; tường lửa chỉ mở 22, 80 (chỉ để chuyển sang HTTPS), 443; SSH chỉ bằng key; tự cài bản vá bảo mật; dữ liệu ban đầu là danh mục mẫu và một tài khoản admin mật khẩu mạnh, không có hai tài khoản seed của dev; runbook "Dựng VPS từ đầu" trong 08 |
| INF-27 | CI/CD: quét image, tự deploy | 5 | Gộp vào `main` → build image, quét lỗ hổng bằng Trivy (chặn lỗ hổng HIGH, CRITICAL đã có bản vá), rồi mới đẩy lên GHCR → SSH vào VPS bằng key deploy riêng (GitHub Secrets, environment `production`) → `prisma migrate deploy` → `docker compose up -d` → smoke test qua tên miền (`/api/v1/categories`, đi qua Cloudflare, Nginx, API, database); smoke test lỗi thì chạy lại image trước; hai lần deploy không chạy chồng nhau; migration theo expand → migrate → contract ([04. Database](04-database.md) mục 6) |
| INF-28 | Runbook rollback và SLO | 1 | Runbook "Deploy lỗi, cần rollback" trong 08: quay về image trước theo tag, và trường hợp không quay được vì migration đã chạy; SLO sơ bộ 99% request `GET /products` < 500 ms trong 28 ngày, đọc từ Prometheus |
| INF-29 | Metrics trên VPS | 2 | Prometheus và Grafana chạy cùng `compose.prod.yaml` trên VPS; Grafana chỉ xem qua SSH tunnel, mật khẩu admin là secret; Prometheus giữ dữ liệu 30 ngày (đủ cho SLO 28 ngày); RAM của Prometheus và Grafana có giới hạn |
| NTF-03 | Email thật qua Resend | 2 | `SMTP_URL`, `MAIL_FROM` theo tên miền của cửa hàng; SPF, DKIM, DMARC khai trên Cloudflare; email đặt hàng tới hộp thư Gmail thật, không vào thư rác; khoá Resend chỉ có quyền gửi; Mailpit không chạy trên VPS |
| WEB-26 | Nhãn bản demo | 1 | Dải "Bản demo: không giao hàng, thanh toán là giao dịch thử" ở mọi trang khách, không che nội dung, đọc được bằng trình đọc màn hình; trang thanh toán ghi cách trả thử bằng thẻ test của VNPay sandbox |
| PAY-06 | VNPay sandbox trên tên miền thật | 2 | URL trả về và URL IPN khai trên trang merchant sandbox trỏ tới tên miền thật; trả thử một đơn bằng thẻ NCB từ đầu tới cuối: IPN về, đơn "Đã thanh toán", email thật tới; ghi lại trong 08 cách đổi sang khoá VNPay thật (chỉ đổi biến môi trường) khi có hợp đồng merchant; **điều kiện đóng mốc** |
| INF-30 | Backup hằng ngày lên Cloudflare R2 | 3 | `pg_dump` mỗi ngày, giữ 7 bản trên VPS và 30 bản trên R2; token R2 chỉ ghi được vào một bucket; thử khôi phục một bản vào database trống và đếm số dòng các bảng chính; một lệnh cho biết lần backup thành công gần nhất; runbook "Khôi phục từ backup" trong 08 |
| INF-31 | E2E trên bản đã deploy | 3 | Sau mỗi lần deploy, Playwright chạy các hành trình chỉ đọc trên tên miền thật: danh sách, lọc, chi tiết, thêm vào giỏ tạm, đăng nhập bằng tài khoản smoke (mật khẩu là secret); không tạo đơn trên dữ liệu thật; hỏng thì job deploy đỏ; **điều kiện đóng mốc** |

Thêm ngày 2026-12-25, làm cùng INF-30:

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| INF-33 | Khôi phục thử | 2 | runbook khôi phục vào database tạm, đếm khớp số đơn; đã chạy thử |
| INF-34 | Dọn dữ liệu đăng nhập cũ | 2 | job mỗi giờ xoá refresh token hết hạn và bộ đếm đăng nhập đã qua cửa sổ; token đã thu hồi mà còn hạn thì giữ |
| INF-35 | Hai worker không đối soát trùng | 2 | hai lần chạy cùng lúc chỉ hỏi VNPay một lần mỗi giao dịch |

Tổng 30 điểm. Thứ tự: INF-24 → INF-25 → INF-26 (cần VPS) → INF-27 → NTF-03 → WEB-26 → PAY-06 → INF-30 → INF-29 → INF-28 → INF-31. M5 làm được 54 điểm, nhưng mốc này phụ thuộc vào việc chủ dự án chuẩn bị VPS, DNS và tài khoản dịch vụ ngoài, nên ước lượng thời gian theo những việc đó.

**Đã chốt khi lập backlog (2026-12-23):**

- Reverse proxy: **Nginx**. Nginx phục vụ luôn file tĩnh của web, thay cho phương án API phục vụ file tĩnh ở [03. Kiến trúc](03-architecture.md) mục 2.
- Image build trên GitHub Actions, đẩy lên **GHCR**; VPS chỉ kéo image về, không build.
- **GitHub Actions tự deploy** qua SSH khi gộp vào `main`; key deploy do chủ dự án tạo, lưu trong GitHub Secrets.
- Traffic đi qua **Cloudflare** (bật proxy); chặng Cloudflare → Nginx dùng chứng chỉ **Cloudflare Origin CA**, chế độ SSL Full (strict). Không dùng certbot: luôn đi qua Cloudflare thì Let's Encrypt chỉ thêm một secret và một job gia hạn.
- Email thật qua **Resend**, gửi được tới mọi địa chỉ ngay mà không qua chế độ sandbox như Amazon SES.
- Backup ngoài VPS lên **Cloudflare R2**, dùng tài khoản Cloudflare có sẵn.
- **Giữ VNPay sandbox** trên VPS, kèm nhãn bản demo. Cổng thanh toán là cách làm chuẩn (chữ ký trên IPN, `querydr`, hoàn tiền bằng API); khoá thật cần hợp đồng merchant của doanh nghiệp, và khi có thì chỉ đổi biến môi trường. SePay (chuyển khoản VietQR, webhook) để sau, làm như phương thức thanh toán thứ hai.
- Môi trường trên VPS gọi là `production` (thay cho `staging` trong 08); chỉ có một VPS.

**Tình trạng (2026-12-26):** cửa hàng chạy thật trên VPS, tự deploy khi gộp vào `main`, có sao lưu trên máy và trên R2, có cảnh báo. Cảnh báo đã thử trên VPS (dừng worker, email được gửi); PAY-06 còn chờ một đơn trả thử bằng VNPay sandbox. Đợt tối ưu backend 2026-12-26 đã xong phần trên máy dev (index, gộp truy vấn, cache; không cần pooler hay bản API thứ hai; thêm ngắt mạch và interface cho VNPay, OpenAPI); lần đo trên VPS của PERF-01 được bỏ qua (chủ dự án quyết ngày 2026-12-26), nên NFR-01 chưa được chốt trên VPS.

**Cần chốt trong M6:**

- ~~Cấu hình VPS và tên miền~~: đã chốt Ubuntu 24.04, 2 vCPU, 4 GB RAM; tên miền `stride.huzgle.me`. CPU loại burstable (dùng credit), cần tính tới khi đo tải ở M7.
- ~~Công cụ quét lỗ hổng image ở INF-27~~: đã chốt Trivy, cài bản ghim phiên bản và kiểm SHA256 như gitleaks.
- Việc chủ dự án tự làm, không gửi secret qua chat hay issue: tạo user và SSH key trên VPS, key deploy cho GitHub, chứng chỉ Origin CA, bản ghi DNS, tài khoản Resend, bucket và token R2, khai URL IPN trên trang merchant sandbox của VNPay.

## 11. Backlog M7

Hiệu năng đo trên VPS, yêu thích, đánh giá. Bảng dưới là thứ tự dự kiến; sau khi deploy xong có thể đổi theo số đo trên VPS. Luật chi tiết: SRS BR-19 → 22, FR-FAV-01 → 03, FR-REV-01 → 05, NFR-01, NFR-07, NFR-14, NFR-15.

**Tình trạng (2026-12-26):** yêu thích và đánh giá đã chạy (FAV-01, REV-01, REV-02); đo tải và mở rộng chưa làm, là đợt kế tiếp.

**Bắt đầu khi nào.** M7 bắt đầu khi INF-31 đã gộp (#234), không đợi PAY-06 và INF-30: hai story đó chỉ chờ chủ dự án đăng ký VNPay sandbox và tạo bucket R2, làm xen vào lúc có. M6 vẫn chỉ đóng khi PAY-06 xong.

**Máy đo là máy đang chạy bản demo** (Azure B2als v2: 2 vCPU, 4 GB RAM, CPU loại burstable). Ba điều phải tính trước khi đo:

- *CPU burstable.* Máy chạy cao hơn mức nền thì tiêu credit; hết credit thì CPU bị hạ về mức nền. Một lần đẩy tải dài có thể gãy vì hết credit chứ không vì code. Mỗi lần đo ghi số credit còn lại (Azure Portal, metric "CPU Credits Remaining") trước và sau, và đo hai mức: lúc còn credit và lúc chỉ còn mức nền. Mức nền mới là sức chịu thật của máy.
- *RAM.* Các container của bản demo đã giới hạn khoảng 3 GB, nên không chạy song song được thêm một bộ PostgreSQL và API để đo. Đo thì tạm dừng bản demo (khung bảo trì, Nginx trả trang "đang bảo trì"), chạy bộ `perf` trên database riêng với seed lớn, xong thì bật lại. Dữ liệu thật không bị đụng.
- *Cloudflare.* Nginx chỉ nhận kết nối từ IP của Cloudflare. Đẩy tải qua Cloudflare đo đúng đường khách đi, nhưng có thể bị Cloudflare coi là tấn công và chặn hoặc bắt thử thách. Đo thẳng vào VPS thì cần mở tạm cho IP của máy chạy k6.

Mức tham chiếu là SLO đã đặt ở INF-28 ([08](08-operations.md#slo-sơ-bộ)): 99% `GET /products` dưới 500 ms. NFR-01 (p95 300 ms ở 20 người dùng) là mục tiêu của mốc.

**Cách làm phần hiệu năng.** Mục tiêu là tìm giới hạn của hệ thống hiện tại rồi thêm thành phần để vượt qua giới hạn đó, không phải thêm thành phần vì nó phổ biến. Mỗi story PERF là một thí nghiệm có năm bước:

1. Tăng tải bằng k6 tới khi hỏng: p95 vượt 300 ms, hoặc lỗi trên 1%.
2. Chỉ ra chỗ nghẽn bằng số liệu: metrics của M5, `EXPLAIN ANALYZE`, `pg_stat_statements`, CPU của từng container.
3. Thêm đúng thành phần cho chỗ nghẽn đó.
4. Đo lại với cùng kịch bản, trên cùng VPS.
5. Ghi số trước và sau vào [11. Nhật ký hiệu năng](11-nhat-ky-hieu-nang.md); thành phần mới có ADR.

Thứ tự trong bảng là dự đoán. Đo xong mà chỗ nghẽn khác thì làm theo số đo, và sửa bảng này trong PR của story đó. Đã đẩy tải cao hết mức máy chịu được mà một thành phần vẫn không cần, thì ghi lại mức tải đã thử và lý do không thêm; đó cũng là một kết quả.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| PERF-01 | Môi trường đo và mốc gốc | 5 | Bộ `perf` trên VPS: PostgreSQL và API riêng, chạy trong khung bảo trì (bản demo tạm dừng, Nginx trả trang bảo trì), không đụng dữ liệu thật; seed lớn đủ NFR-01 (2.000 phối màu, ≥ 25.000 SKU; 26.103 từ PERF-01); k6 chạy từ ngoài VPS, đủ băng thông; tăng dần người dùng ảo tới khi hỏng, ghi điểm gãy (số người dùng, request/s) ở hai mức CPU: còn credit và chỉ còn mức nền; credit CPU ghi trước và sau mỗi lần đo; `pg_stat_statements` bật; runbook "Khung bảo trì để đo tải" trong 08; mốc gốc NFR-01 ở 20 người dùng và điểm gãy ghi vào 11 |
| FAV-01 | API yêu thích | 3 | `PUT`, `DELETE /me/favorites/{slug}` idempotent (định danh bằng slug như mọi API công khai); `GET /me/favorites` mới thêm trước, phân trang, dòng như thẻ sản phẩm; `GET /me/favorites/slugs` cho web đánh dấu nút tim; sản phẩm thứ 101 → 422 `FAVORITES_FULL`, hai request cùng lúc không vượt 100; sản phẩm ngừng bán không hiện nhưng không bị xoá (BR-22, FR-FAV-01 → 03) |
| WEB-24 | Yêu thích trên web | 3 | Nút tim trên thẻ sản phẩm và trang chi tiết, có tên cho trình đọc màn hình và trạng thái `aria-pressed`; chưa đăng nhập thì sang đăng nhập rồi quay lại; trang "Yêu thích" trong tài khoản (FR-FAV-03) |
| REV-01 | API đánh giá | 5 | `PUT /products/{slug}/reviews/me` viết hoặc sửa (BR-20), `DELETE` để xoá, `GET` cho biết khách được đánh giá không và đánh giá hiện có; chưa có đơn `DELIVERED` chứa sản phẩm → 403 `REVIEW_NOT_ALLOWED` (BR-19); `GET /products/{slug}/reviews` phân trang, mới nhất trước; điểm và số đánh giá giữ sẵn trên `products`, cập nhật trong cùng transaction với đánh giá; hai đánh giá cùng lúc không làm lệch điểm; tên rút gọn, không có email (FR-REV-01 → 04) |
| REV-02 | Nhân viên ẩn đánh giá | 2 | `GET /admin/reviews` lọc theo sản phẩm, trạng thái; `PATCH /admin/reviews/{id}` ẩn, hiện lại; ẩn, hiện thì điểm trung bình tính lại trong cùng transaction (BR-21, FR-REV-05) |
| WEB-25 | Đánh giá trên web | 5 | Trang chi tiết: điểm trung bình, số đánh giá, số theo từng mức sao, danh sách phân trang; form chấm sao dùng được bằng bàn phím (radio), chỉ hiện với khách đủ điều kiện; thẻ sản phẩm hiện điểm; trang quản trị "Đánh giá" có lọc, ẩn, hiện (FR-REV-02 → 05) |
| PERF-02 ✅ | Index theo truy vấn chậm nhất | 3 | Đo lại mốc gốc sau khi có đánh giá trên thẻ sản phẩm; `EXPLAIN ANALYZE` trước và sau cho các truy vấn đứng đầu `pg_stat_statements`; thêm index cho bộ lọc, trigram cho tìm kiếm nếu tìm kiếm là chỗ nghẽn (Q4 của PRD); migration có `CONCURRENTLY` nếu được; số trước và sau ghi vào 11 |
| PERF-03 ✅ | Cache cho dữ liệu đọc công khai | 5 | Chỉ làm khi PERF-02 xong mà database vẫn là chỗ nghẽn khi tăng tải. Cache cây danh mục, bộ lọc, trang danh sách; một ADR mới chọn nơi cache (Redis trong API hay micro-cache ở Nginx) và sửa luật "API không chạm Redis" của ADR-0011 nếu chọn Redis; NFR-14 đạt; tỉ lệ trúng cache có trong metrics |
| PERF-04 ✅ | Nhiều bản API sau bộ chia tải | 5 | Chỉ làm khi một bản API chạm giới hạn một nhân CPU trước database. Nginx của M6 chia tải cho nhiều bản API (sửa ADR-0014); thông lượng đo với 1, 2, 4 bản; `req.ip` vẫn là IP khách |
| PERF-05 ✅ | Rate limit dùng chung | 3 | Test đỏ trước: hai bản API cho qua `2 × max` request của một IP; sau đó bộ đếm chung (Redis hoặc PostgreSQL, chọn trong ADR) và NFR-15 đạt; bộ đếm hỏng thì chọn rõ là cho qua hay chặn, và ghi lý do |
| PERF-06 ✅ | Pool kết nối khi nhiều bản API | 3 | Chỉ làm khi số bản × `DATABASE_POOL_SIZE` gần `max_connections`: dựng lại lỗi `too many clients`, theo runbook "Database đầy kết nối" của 08; thêm pooler (PgBouncer hoặc tương đương, chọn trong ADR) và kiểm chứng transaction, `FOR UPDATE`, NFR-02 vẫn đúng qua pooler |
| PERF-07 | LCP trang chi tiết có biên an toàn | 2 | Trung vị LCP trang chi tiết ≤ 2,3 s trên job `perf` (NFR-07), để job không đỏ vì dao động quanh 2,5 s; job `perf` xanh 10 lần liên tiếp thì thêm vào ruleset |
| PERF-09 ✅ | Đo trên VPS: sức chịu, chạy lâu, đăng nhập, mở bán | 3 | Kịch bản đăng nhập dồn dập; bài mở bán và bài 30 phút chạy được từ máy k6 tới VPS; quá tải thì mọi API trả 503 kèm `Retry-After`, không phải 500; số đo trên VPS ghi vào 11 |
| INF-21 ✅ | *(P1)* Xoay vòng `JWT_SECRET` | 2 | Hai khoá chạy song song, mỗi token ghi `kid`; token ký bằng khoá cũ vẫn dùng được tới khi hết hạn; runbook đổi khoá trong 08 ([06. Bảo mật](06-security.md) mục 6) |
| INF-22 | *(P1)* Thay `prom-client` | 1 | Đánh giá `@prometheus-io/client`; dùng được thì thay, test NFR-13 vẫn xanh; chưa dùng được thì ghi lý do và mốc xem lại vào 08 |
| INF-23 ✅ | *(P1)* Nâng điểm mutation | 2 | Unit test cho các file điểm thấp (`payment.ts`, `product-card.ts`, `order-detail.ts`, `page.ts`, `user.ts`); điểm chung ≥ 80% |
| INF-32 ✅ | *(P1)* Cảnh báo khi SLO tụt hay deploy hỏng | 2 | Grafana gửi email qua Resend khi tỉ lệ SLO trong 1 giờ dưới 99%, khi API hay worker không trả `/metrics` quá 5 phút, khi `queue_jobs{state="failed"}` tăng; job `deploy` đỏ thì GitHub đã gửi email sẵn, chỉ cần ghi lại trong 08; mỗi cảnh báo trỏ tới runbook tương ứng; thử bằng cách tạm dừng worker trên VPS |
| PAY-07 | *(P1)* Chuyển khoản VietQR qua SePay | 5 | Phương thức thanh toán thứ hai cạnh VNPay, ADR riêng; trang đơn hiện mã QR, số tiền, nội dung chuyển khoản; webhook của SePay chống trùng theo `id`; sai số tiền hoặc sai nội dung thì vào danh sách cần xử lý tay; luồng VNPay không đổi |

Tổng 56 điểm (44 điểm P0). Thứ tự:

1. PERF-01: đo mốc gốc khi chưa có tính năng mới.
2. FAV-01, WEB-24, REV-01, REV-02, WEB-25: thẻ sản phẩm có thêm điểm đánh giá, nên truy vấn danh sách đổi trước khi tối ưu.
3. PERF-02 → PERF-07, theo số đo.
4. Các story P1.

Ba story PERF-03, 04, 06 có điều kiện: nếu số đo cho thấy không cần, thì story đó kết thúc bằng một mục trong nhật ký hiệu năng thay vì thành phần mới, và không tính điểm. M5 làm được 54 điểm, nên mốc này vừa sức. Nếu vượt 150% ước lượng thì dời các story P1 sang M8.

**Đã chốt khi lập backlog (2026-12-23):**

- Phần hiệu năng làm theo kiểu thí nghiệm như trên. Chủ dự án muốn có số đo trước và sau cho từng thành phần, để kể lại được vì sao mỗi thành phần có mặt.
- Chỉ khách đã nhận hàng mới được đánh giá (BR-19), để điểm đánh giá đáng tin. Không có duyệt trước khi hiện; nhân viên ẩn sau (BR-21). Không có ảnh trong đánh giá, vì upload ảnh để bản 2.
- Yêu thích theo **sản phẩm**, không theo phối màu, và phải đăng nhập; không làm danh sách yêu thích tạm như giỏ tạm.
- Điểm đánh giá giữ sẵn trên `products` (`rating_count`, `rating_sum`), không tính bằng `AVG` mỗi lần mở trang danh sách.
- Mã lỗi mới: `FAVORITES_FULL` (422, FAV-01), `REVIEW_NOT_ALLOWED` (403, REV-01), thêm vào [05. API](05-api.md) mục 3 trong PR của story đó.

**Đã chốt cách đo (2026-12-24, chủ dự án giao cho đề xuất):**

- k6 chạy trên **máy của chủ dự án** (Docker), không thuê thêm máy ảo (đổi ngày 2026-12-24; trước đó định dùng máy ảo Azure tạm cùng vùng). Kịch bản có thời gian nghỉ giữa các bước nên tải nhẹ với máy đo; trong lúc đo theo dõi CPU của máy đo, máy đo quá tải thì ghi rõ chỗ nghẽn là máy đo. IP không ghi vào chat, issue.
- Đo **thẳng vào VPS**, không qua Cloudflare: lúc đo mở cổng 8443 cho đúng IP của máy đo (Network Security Group), xong thì đóng. Đường qua Cloudflare đã có E2E chỉ đọc của INF-31 kiểm.
- **Khung bảo trì buổi tối**, báo trước một ngày trong issue của story; bản demo trả trang "đang bảo trì" trong lúc đo.
- Mốc gốc đo trên image theo SHA của commit trước FAV-01, nên làm tính năng trước khi có máy đo không làm mất mốc gốc.

**Giao diện mới (chủ dự án yêu cầu 2026-12-24).** Làm lại toàn bộ giao diện khách và quản trị theo bộ mock Stride Mono đã duyệt: đen trắng, ảnh là chính, nút viên thuốc, tiêu đề Barlow Condensed. Chỉ đổi giao diện, không đổi API, không đổi luồng; test giữ nguyên ý, chỉ sửa chữ hiển thị khi mock đổi câu.

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| UI-01 | Token, font, `components/ui` | 3 | ADR-0015; token trong `index.css`; Inter và Barlow Condensed tự host; nút viên thuốc 34/46/58 px, ô nhập 56 px (48 px ở quản trị); trang sau đăng nhập tải riêng, JS tải ngay dưới ngân sách |
| UI-02 | Khung trang | 3 | Header: dải tiện ích, logo, menu giữa, ô tìm kiếm viên thuốc, tim, giỏ; mega menu kín bề ngang; menu mobile; footer nhiều cột; dùng được bằng bàn phím; bỏ dải "Bản demo" và số thẻ test VNPay ở trang thanh toán của WEB-26 (chủ dự án chốt 2026-12-24: trang trông như cửa hàng thật) |
| UI-03 | Thẻ sản phẩm, trang chủ | 3 | Thẻ: ảnh vuông nền xám, nhãn màu nhấn, giá sale có % giảm màu xanh; trang chủ: banner chữ lớn, băng chuyền, ô danh mục |
| UI-04 | Danh sách sản phẩm | 3 | Thanh công cụ dính (tiêu đề kèm số lượng, ẩn bộ lọc, sắp xếp); bộ lọc dạng mục mở rộng; chip bộ lọc đang chọn; lưới 3 cột |
| UI-05 | Chi tiết sản phẩm | 3 | Ảnh lớn kèm ảnh nhỏ; cột mua dính; ô phối màu bằng ảnh; lưới size; nút thêm vào giỏ 58 px; đánh giá |
| UI-09 | Cấu trúc web theo Bulletproof React | 3 | ADR-0016 thay ADR-0009 (chủ dự án chốt 2026-12-24); trang về `app/routes/`, phần dùng chung tách `components/ui`, `hooks`, `lib`, `utils`, `types`, `testing`; tính năng chia `api/`, `components/`, `hooks/`, `stores/`, `utils/`, giữ `index.ts`; import `@/`; luật mới ở dependency-cruiser |
| UI-06 | Giỏ, thanh toán, đặt hàng thành công | 3 | Bố cục hai cột với tóm tắt đơn; header rút gọn ở thanh toán; đặt hàng thành công có mã đơn lớn |
| UI-07 | Đăng nhập, tài khoản, 404 | 3 | Form một cột giữa trang; menu tài khoản bên trái; đơn của tôi, chi tiết đơn, sổ địa chỉ, yêu thích, 404 theo mock |
| UI-08 | Trang quản trị | 5 | Menu trái 240 px, nền `neutral-50`, khung trắng viền 1 px; bảng, form, trang đơn theo mock; mật độ `compact` |

**Cần chốt trong M7:**

- Công cụ cho thành phần mới, hỏi chủ dự án trước khi viết ADR: nơi cache (PERF-03), pooler kết nối (PERF-06). Bộ chia tải của PERF-04 là Nginx, đã chốt ở M6.

## 12. Backlog đợt Studio

Chủ dự án yêu cầu 2026-12-24: một bộ component theo bản mock Studio dùng cho cả dự án ([ADR-0017](adr/0017-he-component-studio.md), [ADR-0018](adr/0018-chuyen-dong-css.md)), thêm các tính năng của mock, và dọn lỗi, code thừa ở API và web. Sửa lỗi làm trước vì đang chạy thật. Mỗi story một issue; story quá 400 dòng thì tách nhiều PR. Tài liệu và luật (SRS, API, database, 03, 10) sửa trong PR của story làm ra chúng.

Lỗi ở giai đoạn 1 tìm thấy khi đọc code: mỗi lỗi phải có test đỏ trước; không dựng lại được thì ghi vào issue và bỏ.

| GĐ | ID | Story và acceptance criteria |
|---|---|---|
| 1 | REF-11 | Phiên và thử lại: phiên hết thì xoá mọi cache `['me', …]`; không thử lại lỗi 4xx; API lỗi tạm thời không đẩy người đang đăng nhập sang trang đăng nhập; `?tiep=` không ra được ngoài tên miền |
| 1 | CART-07 | Giỏ: gửi lại yêu cầu gộp không cộng hai lần; giỏ tạm hỏng không chặn gộp; giỏ tải lỗi thì không ghi đè số lượng; câu báo "không gộp được" còn tới khi khách đóng |
| 1 | REF-14 | Trang và form: đổi sản phẩm thì bỏ size, chữ đang gõ của sản phẩm trước; không xoá môn thể thao khi danh sách môn chưa tải; lỗi API luôn hiện; thao tác lỗi có câu báo; bộ lọc sai không thành trang lỗi |
| 1 | PAY-08 | Huỷ đơn thì giao dịch chờ hết hiệu lực; đối soát cả giao dịch đã hết hạn trong 24 giờ, xoay vòng; huỷ và IPN cùng lúc không báo sai; một đơn lỗi không chặn cả lô |
| 1 | PAY-10 | Đặt hàng mất phản hồi không sinh đơn trùng và khách biết đơn đã tạo; Back từ VNPay không kẹt; trang đơn đã huỷ không chờ VNPay; email nhắc trả tiền và hoàn tiền |
| 1 | PAY-09 | Ghi nhận đã hoàn tiền (không hai lần); thu hai lần trên một đơn cũng vào hàng cần hoàn |
| 1 | REF-12 | Hằng dùng chung về một chỗ; đặt tồn kho trả đúng số vừa ghi |
| 1 | REF-13 | Chia repository đọc và ghi, bỏ `export` thừa; hành vi không đổi |
| 1 | REF-15 | API chia theo module (ADR-0019): chỉ đổi chỗ file, hành vi và test giữ nguyên; `pnpm boundaries` chặn import chéo module không qua `index.ts`, service chạm module khác trái chiều, `shared/` import module |
| 2 | UI-10 | `pnpm ui:guard` trong job `check`, kèm danh sách ngoại lệ hiện có |
| 2 | UI-11 → UI-15 | `components/` chia sáu nhóm; token, font, logo mới; component `actions/`, `forms/`, `display/`, `navigation/`, `overlays/`, `feedback/`, thay hết chỗ viết tay tương ứng |
| 3 | UI-16, UI-17 | Header, mega menu, tìm kiếm có gợi ý, footer; khung quản trị |
| 3 | CAT-10 | Ảnh sản phẩm thật trong repo; validator nhận đường dẫn `/catalog/…`; dữ liệu đã deploy đổi bằng migration, đơn cũ giữ ảnh cũ |
| 4 | CART-08, CAT-11 | Xem trước giá giỏ tạm, gợi ý phối cùng; sắp xếp bán chạy 30 ngày |
| 4 | ORD-12, ORD-13 | Giao tiêu chuẩn miễn phí, giao nhanh 40.000₫; mã giảm giá 1–90% tiền hàng, có hạn và lượt, huỷ đơn thì trả lượt; tổng tiền do API tính |
| 4 | UI-18 → UI-22, AUTH-09 | Chi tiết, ngăn kéo giỏ, trang chủ, danh sách, thanh toán ba bước, tài khoản; sửa họ tên |
| 5 | ADM-08 → ADM-11 | API tổng quan và doanh thu; tìm không phân biệt dấu, sắp xếp đơn; danh sách mọi SKU; mã giảm giá |
| 5 | UI-23 → UI-28 | Trang quản trị: tổng quan có biểu đồ, đơn hàng và thao tác hàng loạt, tồn kho sửa nháp, sản phẩm, mã giảm giá, đánh giá |
| 6 | UI-29 | `ui:guard` không còn ngoại lệ, không còn file hằng class |

Thêm ngày 2026-12-25 (tài khoản):

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| AUTH-10 | Đổi mật khẩu | 2 | cần mật khẩu hiện tại, có giới hạn số lần thử; các phiên khác bị thu hồi, máy đang dùng được cấp phiên mới |
| AUTH-11 | Quên mật khẩu | 5 | link dùng một lần, hết hạn 30 phút, chỉ lưu bản băm; email lạ nhận cùng câu trả lời; có giới hạn số lần |
| AUTH-12 | Xác minh email | 3 | link một lần hết hạn 24 giờ; chưa xác minh vẫn mua được, chỉ được nhắc |
| UI-31 | Trang chính sách và liên hệ | 3 | một bảng "Giao hàng và đổi trả" (kèm bảo mật, liên hệ) mở từ footer và trang chi tiết; chỉ viết điều cửa hàng làm thật |
| NTF-05 | Email dùng mẫu Handlebars | 2 | một mẫu chung; email đơn có tiến trình, ảnh, bảng tiền; giữ bản text; chữ do khách nhập được escape |
| ORD-14 | Mã vận đơn | 2 | bắt buộc khi chuyển sang "đang giao"; hiện ở đơn và email |
| AUTH-13 | Phiên đăng nhập | 2 | xem thiết bị đang đăng nhập, đăng xuất từng cái hoặc mọi thiết bị khác; không đụng được phiên người khác |
| RET-01 | API đổi trả | 5 | BR-28; hai yêu cầu cùng lúc không trả quá số đã mua; nhận hàng cộng kho một lần; email mỗi bước |
| RET-02 | Đổi trả trên web | 3 | khách gửi và theo dõi ở trang đơn; nhân viên xử lý ở trang quản trị |
| NTF-04 | Báo khi có hàng lại | 3 | đăng ký ở size hết hàng; mỗi đăng ký gửi đúng một email khi có hàng |
| UI-32 | Bám mock sát hơn | 3 | font và độ khít tiêu đề như mock; banner ba slide bấm tay; tài khoản, tiến độ đơn, tổng quan quản trị gọn trên điện thoại |

Thêm ngày 2026-12-25 (đợt 4, quản trị):

| ID | Story | Điểm | Acceptance criteria |
|---|---|---|---|
| ADM-16 | Phân quyền nhân viên | 3 | ba vai trò nhân viên; mỗi route quản trị khai quyền, route chưa khai thì test đỏ; web ẩn mục không được dùng |
| ADM-12 | Nhật ký thao tác | 3 | ai, việc gì, trước và sau; cùng transaction với thay đổi; không sửa, không xoá được |
| ADM-15 | Quản lý khách hàng | 3 | tìm, đổi vai trò, khoá và mở; khoá thì mất mọi phiên; không tự sửa mình |
| ADM-13 | Danh mục và môn | 3 | thêm, sửa, ẩn; hai cấp; ẩn không ngừng bán; web quản trị chọn được cả mục đang ẩn |
| ADM-17 | Xuất CSV, sửa doanh thu | 3 | đơn và doanh thu theo khoảng ngày; an toàn khi mở bằng Excel; doanh thu trừ tiền đổi trả đã hoàn |
| ADM-14 | Tải ảnh sản phẩm lên | 3 | tải thẳng lên R2 bằng link ký sẵn; chặn loại và dung lượng; chưa cấu hình thì ẩn nút |

## 13. Rủi ro tiến độ

- M3 là mốc khó nhất. Dành **gấp rưỡi** thời gian so với ước lượng, và đọc G4.06, G4.07 trước khi bắt đầu.
- Nếu M1 vượt 150% ước lượng thì cắt CAT-07 (facets) và WEB-04 sang M4.
