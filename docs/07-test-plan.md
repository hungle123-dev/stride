# 07. Test plan

| Trạng thái | Cập nhật | Bài học |
|---|---|---|
| Đã duyệt | 2026-12-30 | G5.01 → G5.06 |

## 1. Mục tiêu

Chứng minh bằng test tự động rằng các **rào chắn** trong PRD luôn đúng: không bán quá tồn kho, không tạo đơn trùng, huỷ đơn thì trả hàng về kho. Mọi thứ khác phục vụ mục tiêu đó.

## 2. Kim tự tháp kiểm thử

| Tầng | Kiểm cái gì | Công cụ | Database | Chạy khi | Tỉ lệ |
|---|---|---|---|---|---|
| **Unit** | `models/` (Money, pricing, máy trạng thái, mã đơn), service có logic rẽ nhánh | Vitest | Không | Mỗi lần lưu file, mỗi PR | ~70% |
| **Integration** | Route → controller → service → PostgreSQL thật: transaction, ràng buộc, đồng thời, phân quyền | Vitest + Supertest + Testcontainers (PostgreSQL 17) | Container riêng cho mỗi lần chạy | Mỗi PR (CI) | ~25% |
| **E2E** | 4 hành trình chính trên trình duyệt thật | Playwright | `e2e/run.ts` dựng PostgreSQL, Redis, Mailpit mới (Testcontainers), API, worker và web bản build; thêm các hành trình chỉ đọc trên VPS (mục 4.6) | Mỗi PR (job `e2e`); sau mỗi lần deploy | ~5% |
| **Hiệu năng trang** | NFR-07: LCP, CLS ở trang chủ, danh sách, chi tiết | Lighthouse (`pnpm perf`) | Như E2E | Mỗi PR (workflow `perf`, không chặn merge hay deploy) | |
| **Load** | NFR-01, đợt mở bán | k6 | Seed lớn | Thủ công, trước mỗi mốc liên quan | |

Component React có logic (bộ lọc, chọn size) được test bằng Vitest + Testing Library. Không viết snapshot test cho giao diện.

## 3. Quy ước

- File: `*.test.ts` (unit), `*.int.test.ts` (integration), `e2e/tests/*.spec.ts`.
- Mẫu **AAA** (Arrange, Act, Assert); một hành vi một test.
- **Tên test ghi ID yêu cầu**: `it('FR-ORD-02: rolls back every line when one SKU is short')`. Ma trận truy vết (mục 6) được sinh bằng script grep các ID này. Mã nào được dùng, cách đặt tên `describe` và factory: [10. Quy ước code](10-quy-uoc-code.md) mục 4.
- Integration test **không mock database**. Mỗi file test làm sạch dữ liệu bằng `resetDatabase()` (`TRUNCATE … CASCADE`) trong `beforeEach`. Vì mọi file dùng chung một container, các file integration chạy **lần lượt**; test đồng thời (TC-ORD-04) chạy song song **bên trong** một file.
- Dữ liệu test tạo bằng factory (`makeProduct()`, `makeSku({ stock: 1 })`), không phụ thuộc seed.
- Không dùng `sleep`. Thời gian được tiêm vào qua tham số `now` hoặc `vi.useFakeTimers()`.

## 4. Test case then chốt

### 4.1. Đặt hàng và tồn kho

| ID | Kịch bản (Given / When / Then) | Yêu cầu |
|---|---|---|
| TC-ORD-01 | Giỏ có 2 SKU đủ hàng / đặt hàng / 201, tồn kho mỗi SKU giảm đúng số lượng, giỏ rỗng, có 1 dòng lịch sử `→ PENDING` | FR-ORD-01, 02, 05, 11 |
| TC-ORD-02 | SKU A đủ hàng, SKU B còn 1 mà đặt 2 / đặt hàng / 409 `OUT_OF_STOCK` chỉ ra B; tồn kho A **không đổi**; không có đơn | FR-ORD-02, BR-05 |
| TC-ORD-03 | Giá đổi sau khi khách xem giỏ / đặt hàng với `expectedTotal` cũ / 409 `PRICE_CHANGED` kèm tổng mới; không trừ kho | FR-ORD-03 |
| TC-ORD-04 | **50 khách**, mỗi người có SKU X (còn 1) trong giỏ / cùng đặt hàng song song (`Promise.all`) / đúng 1 đơn 201, 49 lỗi 409, `stock = 0`. Lặp 20 lần | **NFR-02** |
| TC-ORD-05 | Khách 1 đặt [A, B], khách 2 đặt [B, A] song song, mỗi SKU đủ hàng cho cả hai / cả hai thành công, không deadlock, tồn kho đúng | ADR-0005 |
| TC-ORD-06 | Cùng `Idempotency-Key` gửi 10 lần song song / đúng 1 đơn; mọi phản hồi trả cùng `code` | **NFR-03**, FR-ORD-04 |
| TC-ORD-07 | Cùng key, body khác / 409 `IDEMPOTENCY_KEY_REUSED` | FR-ORD-04 |
| TC-ORD-08 | Thiếu header `Idempotency-Key` / 400 | FR-ORD-04 |
| TC-ORD-09 | Cùng giỏ / báo giá và đặt với giao tiêu chuẩn → phí 0₫; giao nhanh → 40.000₫; `expectedTotal` của cách khác → `PRICE_CHANGED` | BR-07, BR-23 |
| TC-ORD-10 | Sửa giá sản phẩm sau khi đặt / xem đơn cũ / vẫn hiện giá lúc đặt | BR-11 |

### 4.2. Trạng thái đơn

| ID | Kịch bản | Yêu cầu |
|---|---|---|
| TC-ST-01 | Unit test **toàn bộ bảng chuyển trạng thái** (5 × 5 ô × 2 vai trò), dạng `it.each` | SRS 3.1 |
| TC-ST-02 | Khách huỷ đơn `PENDING` / tồn kho được trả đủ, `CANCELLED`, có lịch sử | FR-ORD-10, BR-09 |
| TC-ST-03 | Khách huỷ đơn `CONFIRMED` / 409 `INVALID_TRANSITION`; tồn kho không đổi | BR-08 |
| TC-ST-04 | Hai nhân viên cùng chuyển `PENDING → CONFIRMED` / 1 thành công, 1 lỗi 409; chỉ 1 dòng lịch sử | FR-ADM-07 |
| TC-ST-05 | Huỷ từ `CONFIRMED` mà không có lý do / 400 | FR-ADM-06 |
| TC-ST-06 | `SHIPPING → DELIVERED` / `paymentStatus = PAID` | BR-12 |

### 4.3. Bảo mật và phân quyền

| ID | Kịch bản | Yêu cầu |
|---|---|---|
| TC-SEC-01 | Khách A gọi `GET /orders/{mã đơn của B}` / 404 | FR-ORD-09 |
| TC-SEC-02 | Khách gọi mọi route `/admin/*` / 403 (test lặp qua toàn bộ router) | FR-ADM |
| TC-SEC-03 | Đăng ký kèm `"role":"ADMIN"` / 400 (trường lạ) hoặc tạo `CUSTOMER` | FR-AUTH-07 |
| TC-SEC-04 | Dùng lại refresh token đã xoay / 401 `TOKEN_REUSED`; token mới nhất của cùng family cũng bị thu hồi | FR-AUTH-04 |
| TC-SEC-05 | Đăng nhập sai lần thứ 6 trong 15 phút / 429 | NFR-05 |
| TC-SEC-06 | Log của request đăng nhập không chứa mật khẩu và token | NFR-04 |

### 4.4. Danh mục

| ID | Kịch bản | Yêu cầu |
|---|---|---|
| TC-CAT-01 | Lọc `size=42`, phối màu P có size 42 nhưng `stock = 0` / P **không** có trong kết quả | FR-CAT-04 |
| TC-CAT-02 | `color=BLACK,WHITE&gender=MEN` / kết quả là (đen HOẶC trắng) VÀ nam | FR-CAT-03 |
| TC-CAT-03 | Lọc giá theo giá sale, không theo giá gốc | FR-CAT-03, BR-02 |
| TC-CAT-04 | Tìm "giay chay" khớp "Giày chạy"; "quần đùi" ra quần short; "stiker" ra Striker; "size 42" chỉ ra hàng còn size 42 | FR-CAT-06 |
| TC-CAT-05 | Phản hồi chi tiết không chứa trường `stock` | FR-CAT-08 |
| TC-CAT-06 | Mở danh mục cha "Giày" / có cả sản phẩm của danh mục con | FR-CAT-02 |

### 4.5. E2E (Playwright)

1. **Mua hàng:** trang chủ → lọc giày chạy nam size 42 → chọn phối màu → thêm vào giỏ tạm khi chưa đăng nhập (WEB-12) → xem giỏ → đăng nhập → giỏ tạm được gộp vào giỏ (FR-CART-06) → đặt hàng → thấy mã đơn → đơn có trong "Đơn của tôi".
2. **Xử lý đơn:** nhân viên đăng nhập → thấy đơn mới → xác nhận → đang giao → đã giao.
3. **Huỷ đơn:** khách huỷ đơn `PENDING` → trang chi tiết sản phẩm hiện lại size đó còn hàng.
4. **Thanh toán online:** khách chọn VNPay ở trang thanh toán → đặt hàng → sang trang VNPay → VNPay gửi IPN → khách quay về chi tiết đơn, thấy "Đã thanh toán" → Mailpit có email đặt hàng và email thanh toán.

File: `purchase.spec.ts` (E2E-1), `process-order.spec.ts` (E2E-2), `cancel-order.spec.ts` (E2E-3), `online-payment.spec.ts` (E2E-4), `retry-payment.spec.ts` (E2E-5), `return-refund.spec.ts` (E2E-6), `drop-purchase.spec.ts` (E2E-7) trong `e2e/tests/`. Hành trình 1 bấm cả phần đặt hàng; hành trình 2 và 3 dựng dữ liệu qua API (`e2e/support/api.ts`) rồi chỉ bấm phần mình kiểm tra:

- Hành trình 2: khách đặt một đơn.
- Hành trình 3: nhân viên đặt tồn một size về 1, rồi khách đặt đúng đôi đó. Size vì thế hết hàng, và chỉ lần huỷ đơn (trả kho, BR-09) mới làm nó có hàng lại.
- Hành trình 4: khách có sẵn giỏ và địa chỉ. Test đóng vai trang VNPay bằng `page.route`: kiểm chữ ký và số tiền của URL thanh toán, gửi IPN ký bằng khoá E2E (`e2e/support/vnpay.ts`, viết độc lập với code ký của API), rồi chuyển khách về `vnp_ReturnUrl`. Không gửi IPN thì trang không được hiện "Đã thanh toán": trạng thái lấy từ API, không lấy từ tham số trên URL (BR-15).

- Hành trình 5: VNPay báo khách huỷ ở lần đầu, rồi báo thành công ở lần "Thanh toán lại".
- Hành trình 6: đơn đã giao dựng qua API; khách xin trả, nhân viên chấp nhận, nhận hàng, ghi hoàn tiền.
- Hành trình 7: đợt mở bán mở sau vài giây; khách chờ đếm ngược rồi "Mua ngay". Dùng sản phẩm riêng và đóng đợt khi xong.

Mỗi hành trình tự dựng dữ liệu, nên chạy riêng được (`-g "E2E-3"`) và chạy lại được trên cùng database.

`accessibility.spec.ts` (NFR-06) đi theo hành trình 1 nhưng chỉ dùng Tab, Enter, Space: hàm `tabTo` bấm Tab tới khi đúng phần tử nhận focus, không gọi `focus()` hay `click()`. Spec này cũng mở năm trang khách ở 360 px và kiểm tra trang không rộng hơn màn hình.

`home.spec.ts` (NFR-11) kiểm trang chủ:

- Bật `reducedMotion: 'reduce'` thì không phần tử nào có `transition`, `animation` hay cuộn mượt, kể cả khi rê chuột lên ô ảnh.
- Chờ 6 giây thì vị trí cuộn của trang và của các băng chuyền không đổi, và không có animation nào đang chạy (WCAG 2.2.2).
- Nút xem tiếp, xem trước của băng chuyền dùng được bằng bàn phím.
- Mọi link của trang chủ tới trang danh sách đều có ít nhất một sản phẩm.

### 4.6. E2E trên bản đã deploy

Sau mỗi lần deploy, job `deploy` chạy `pnpm --filter e2e smoke` (`e2e/smoke.config.ts`) vào https://stride.huzgle.me; hỏng thì job đỏ. Dữ liệu là dữ liệu thật, nên chỉ có hành trình chỉ đọc:

1. **SMOKE-1:** trang chủ → Nam → lọc Chạy bộ → chi tiết sản phẩm đầu tiên → chọn phối màu, size còn hàng (tồn kho thật đổi theo khách mua, nên không cố định size) → thêm vào giỏ tạm.
2. **SMOKE-2:** tài khoản smoke đăng nhập → "Đơn của tôi" → đăng xuất. Đăng nhập trong một trình duyệt mới, không có giỏ tạm, nên không có bước gộp giỏ ghi vào database.

Mọi request ghi tới API trừ đăng nhập, đăng xuất, làm mới token bị `page.route` chặn ngay trong trình duyệt và làm test đỏ: giao diện đổi mà vô tình gọi API ghi (đặt hàng, gộp giỏ) thì test hỏng thay vì ghi vào dữ liệu thật. Khác E2E trên máy, smoke được thử lại một lần trên CI vì đi qua Internet ngay sau lúc container khởi động lại.

Tài khoản smoke là khách thường `smoke@stride.huzgle.me`, không có đơn; email nằm ở biến `SMOKE_EMAIL`, mật khẩu ở secret `SMOKE_PASSWORD` của environment `production`. Chạy từ máy: `SMOKE_EMAIL=… SMOKE_PASSWORD=… pnpm --filter e2e smoke`; `SMOKE_URL` đổi trang đích.

### 4.7. Chấm điểm tìm kiếm

`pnpm search:eval` dựng PostgreSQL riêng với dữ liệu mẫu, chạy bộ câu trong `apps/api/eval/questions.ts` qua đúng service của `GET /products` và in điểm. Cần Docker; chạy tay, không chặn PR.

- **Đáp án** chấm 1–3 theo đặc điểm món hàng, trước khi xem máy trả về gì. Câu có điều kiện (giá, size, giới tính) mà sai điều kiện thì không được điểm.
- **nDCG@10**: món hợp đứng càng cao thì điểm càng cao, 1 là tốt nhất. **recall@10**: bao nhiêu phần món hợp nằm trong 10 món đầu.
- **40 câu để chỉnh** được in từng câu sai. **60 câu cất riêng** chỉ chạy bằng `--final` khi chốt và chỉ in điểm chung: chỉnh code theo chúng thì điểm hết ý nghĩa.

Điểm trên 40 câu, tìm theo từ (CAT-12), 2027-01-01:

| Nhóm | Số câu | nDCG@10 | recall@10 | Không ra gì |
|---|---|---|---|---|
| Tên, mã | 10 | 0,975 | 1,000 | 0% |
| Nhu cầu | 14 | 0,066 | 0,071 | 93% |
| Không dấu, gõ sai | 8 | 0,953 | 1,000 | 0% |
| Kèm điều kiện | 4 | 0,195 | 0,111 | 75% |
| Không bán | 4 | – | – | 100% (cao là tốt) |
| **Chung**, trừ "Không bán" | 36 | 0,530 | 0,540 | 44% |

Sau SRCH-05 (hiểu giá, giới tính): nhóm "Kèm điều kiện" lên 1,000, điểm chung lên 0,619, các nhóm khác không đổi.

**Điểm nền hiện tại**, sau khi kho từ 51 lên 118 mẫu và chấm lại đáp án (SRCH-09), 2027-01-02. Mô hình ở SRCH-03 so với bảng này, không so với bảng trên:

| Nhóm | Số câu | nDCG@10 | recall@10 | Không ra gì |
|---|---|---|---|---|
| Tên, mã | 10 | 0,921 | 0,950 | 0% |
| Nhu cầu | 14 | 0,052 | 0,048 | 93% |
| Không dấu, gõ sai | 8 | 0,896 | 0,940 | 0% |
| Kèm điều kiện | 4 | 0,930 | 0,836 | 0% |
| Không bán | 4 | – | – | 100% (cao là tốt) |
| **Chung**, trừ "Không bán" | 36 | 0,579 | 0,584 | 36% |

Điểm thấp hơn vì nhiều món gần giống nhau hơn, không phải vì tìm kiếm kém đi: code tìm kiếm không đổi.

Giới hạn: một người viết cả câu hỏi lẫn đáp án, và câu hỏi là tưởng tượng chứ chưa lấy từ khách thật.

## 5. Ngưỡng chất lượng (chạy trên CI, chặn gộp PR)

| Kiểm tra | Ngưỡng |
|---|---|
| Typecheck (`tsc`), lint (`oxlint`) | 0 lỗi |
| Unit + integration | 100% đạt; **không có test bị `skip`** khi chưa có issue đi kèm |
| Coverage `services/`, `repositories/`, `models/` | ≥ 80% dòng và nhánh (NFR-08) |
| Định dạng (`prettier --check`) | 0 file lệch |
| Quy tắc phụ thuộc giữa các tầng (`dependency-cruiser`), tên và vị trí file (`ls-lint`) | 0 vi phạm |
| Tiêu đề PR theo Conventional Commits | Đạt |
| `pnpm audit --audit-level high` | 0 lỗ hổng |
| Mutation testing (Stryker) trên các thư mục `models/` | Điểm ≥ 80% (≥ 70% tới INF-23), chạy hằng tuần, không chặn PR (workflow `mutation`) |

Mutation testing: `pnpm --filter api test:mutation` (Stryker, `apps/api/stryker.config.mjs`) đột biến từng chỗ trong các thư mục `models/` rồi chạy lại unit test (`vitest-unit.config.ts`, không có integration test để khỏi cần Docker). Đột biến còn sống nghĩa là có thay đổi sai mà không test nào thấy. Dưới 80% thì lệnh thoát lỗi. Báo cáo HTML nằm ở `apps/api/reports/mutation/`; trên CI là artifact `mutation-report`. Lần đo đầu (INF-20): **76,84%**. Thấp nhất là `payment.ts` (54%: phần ký `querydr` và đối soát chủ yếu do integration test phủ), `product-card.ts` (65%), `duration.ts` (73%), `order-email.ts` (79%); `order-detail.ts`, `page.ts`, `user.ts` chưa có unit test. INF-23 (M7) thêm unit test cho phần `querydr`, thanh toán lại, câu trả lời IPN của `payment.ts` (54% → 94%) và cho các file còn lại: điểm chung **89,93%**.

## 6. Ma trận truy vết

Ma trận không chép tay: mỗi tên test mở đầu bằng ID yêu cầu, nên tìm ID trong `apps/*/tests`, `apps/web/src` và `e2e/tests` là ra test của nó.

Script `pnpm trace` (story INF-07) liệt kê ID trong [02. SRS](02-srs.md) chưa xuất hiện trong **tên** test nào (tham số đầu của `it`, `test`, `describe`; comment không tính). Có hai chế độ:
- **`pnpm trace`** (trên máy): mã thoát 1 khi mốc hiện tại hoặc mốc trước còn yêu cầu P0 chưa có test. Phải thoát mã 0 thì mới **đóng mốc** và đổi "Mốc hiện tại".
- **`pnpm trace --past-only`** (trên CI): chỉ **chặn PR** khi mốc **đã qua** còn thiếu test; mốc đang làm chỉ được liệt kê. Nhờ vậy PR giữa mốc không bị đỏ vì những story chưa tới lượt.
- Ở cả hai chế độ, một test `it`/`test` không mở đầu tên bằng mã ([10. Quy ước code](10-quy-uoc-code.md) mục 4) cũng làm mã thoát 1.

Yêu cầu tới hạn khi:
- **FR:** tới hạn ở mốc của nhóm (CAT M1, AUTH M2, CART và ORD M3, ADM M4, PAY và NTF M5), nếu thuộc ít nhất một user story P0.
- **NFR:** tới hạn ở mốc đầu tiên trong cột "Mốc" của SRS, nhưng chỉ khi cột "Cách đo" có chữ "test". NFR đo bằng k6, Lighthouse, coverage hay review được liệt kê riêng, không chặn.
- **BR:** chỉ liệt kê, không chặn, vì SRS không gắn mốc cho luật nghiệp vụ.
- **Mốc hiện tại** đọc từ dòng đầu của [09. Lộ trình](09-roadmap.md); đổi dòng đó khi bắt đầu mốc mới.

## 7. Definition of Done (cho mỗi story)

- [ ] Mọi acceptance criteria của story có test tự động, tên test ghi ID yêu cầu
- [ ] CI xanh (mục 5)
- [ ] Đã tự review theo checklist trong mẫu PR (`.github/pull_request_template.md`); nếu đụng bảo mật thì theo cả checklist ở [06](06-security.md#7-checklist-cho-mỗi-pr)
- [ ] Tài liệu liên quan đã cập nhật trong cùng PR (API, database, ADR nếu có quyết định mới)
- [ ] Chạy thử trên máy: thao tác bằng tay đúng luồng của story ít nhất một lần
- [ ] Gộp vào `main` bằng squash merge, commit theo Conventional Commits

**Hợp đồng phản hồi web ↔ API.** `apps/web/contract/api-contract.ts` so kiểu phản hồi của API (giỏ, báo giá, đơn, sản phẩm) với kiểu web đang đọc; `pnpm typecheck` báo lỗi khi hai bên lệch.
