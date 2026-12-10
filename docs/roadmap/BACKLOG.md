# Backlog M1–M5: story và story point

> Backlog để **lập kế hoạch xây website**, đi cùng [ROADMAP](ROADMAP.md). Mỗi story là một **lát cắt dọc** (backend + frontend + test, xong là chạy được) và mang ID trong [SRS](../product/SRS.md). Cách ước lượng theo bài G2.05.

## 1. Quy ước ước lượng (G2.05)

- **Story point (SP)** đo độ lớn **tương đối**: khối lượng + độ phức tạp + độ không chắc chắn. Không quy đổi ra giờ để lập kế hoạch (G2.05 §4.1, §4.4).
- **Thang 1, 2, 3, 5, 8.** Story trên 5 SP thì xem có tách được không; trên 8 SP thì bắt buộc tách theo **SPIDR** (G2.05 §4.2, §7.3, §11.2).
- **Tách theo hành vi, không tách theo tầng.** Không có story "chỉ làm domain" hay "chỉ viết test" (G2.05 §7.2).
- **Task** bên trong story (viết test, sửa docs) không có SP (G2.05 §7.3).
- **Hình nón bất định** (G2.05 §8.3): mốc hiện tại (M2) được tách chi tiết. M3–M5 mới ước lượng thô và **được ước lượng lại** ở buổi planning đầu mỗi mốc. Che số cũ rồi so với story tham chiếu (G2.05 §5.4).
- Một story **xong** khi đạt Definition of Done trong [CONTRIBUTING](../../CONTRIBUTING.md). Story dở không được tính một phần điểm (G2.05 §6.1).

## 2. Story tham chiếu (thước đo, lấy từ M1 đã xong)

Khi ước lượng một story mới, so nó với một story nhỏ hơn và một story lớn hơn trong bảng này (tam giác hóa, G2.05 §4.3).

| SP | Story tham chiếu | Vì sao lớn chừng đó |
|---|---|---|
| 1 | Chuyển ADR-0006 sang API-first (PR #3) | Chỉ sửa docs, không có ẩn số |
| 2 | M1-05 ArchUnit + Modulith | Ít code, nhưng phải hiểu luật phụ thuộc để viết rule đúng |
| 3 | M1-04 cây danh mục: read model SQL + API + migration + IT | Đi qua cả 3 tầng; một câu SQL, dựng cây trong bộ nhớ, có Testcontainers |
| 5 | M1-09 Dockerfile multi-stage + compose + Nginx | Nhiều công cụ mới, nhiều cấu hình; healthcheck và thứ tự khởi động khó kiểm chứng |
| 8 | (M1 chưa có) | Nhiều phần mới, nhiều ẩn số. Gặp story cỡ này thì tách trước khi làm |

## 3. M1: Khung chạy được ✅ (27 SP)

| ID | Story | SRS | SP |
|---|---|---|---|
| M1-01 | Repo, Maven Wrapper, Spotless, Checkstyle, JaCoCo, CONTRIBUTING | — | 2 |
| M1-02 | CI: job backend ∥ frontend trên mọi PR, build image khi push `main` | — | 3 |
| M1-03 | `platform`: Problem Details có `code` + `traceId`, `ApiResponse`, request id | — | 3 |
| M1-04 | Cây danh mục: read model SQL, `GET /api/v1/categories/tree`, Flyway + seed | NAV-03, 04, 05 (phần đọc) | 3 |
| M1-05 | ArchUnit + `ApplicationModules.verify()` | — | 2 |
| M1-06 | Layout: announcement bar, thanh tiện ích, header có icon, mega menu, footer | NAV-01..04, 07, 09 | 5 |
| M1-07 | Menu mobile dạng panel trượt, đi sâu từng cấp | NAV-06 | 2 |
| M1-08 | Trang danh mục có breadcrumb; trang 404 | NAV-08 | 2 |
| M1-09 | Dockerfile multi-stage `api`/`web`, `compose.yaml` profile `full`, Nginx | — | 5 |

**Ghi chú:**
- Hai PR sửa CI (#1, #2) là bug, không phải story, nên không có SP.
- NAV-05 (ẩn/hiện, sắp xếp **từ trang quản trị**) mới xong phần đọc. Phần quản trị nằm ở M2-06.
- Badge giỏ hàng (NAV-07) đang cố định là 0, có số thật khi có giỏ (M3-01).
- **Velocity:** M1 làm liền một mạch, không chia sprint, nên chưa có velocity. Từ M2 mới bắt đầu đo (mục 8).

## 4. M2: Duyệt sản phẩm (đang làm, 89 SP)

M2 lớn gấp ~3 lần M1, nên được chia thành **6 phần**. Mỗi phần là một lát cắt dọc có **mục tiêu** và **demo** riêng: xong phần nào thì CI xanh, chạy được qua Nginx và demo được phần đó, không đợi hết M2 (G2.05 §7.1–7.2). Mỗi story là một nhánh, một PR. Làm theo thứ tự M2.1 → M2.6 vì phần sau dùng dữ liệu hoặc hạ tầng của phần trước.

```
M2.1 Hợp đồng API ─► M2.2 Admin + lõi domain ─► M2.3 PLP ─► M2.4 PDP + review ─► M2.5 Tìm kiếm + trang chủ ─► M2.6 Hiệu năng ══► v0.2.0
   9 SP                  24 SP                     17 SP       15 SP                  14 SP                        10 SP
```

### 4.1 M2.1: Hợp đồng API (9 SP, ước lượng lại từ 6)

**Mục tiêu:** Mọi endpoint có spec trong `openapi.yaml` viết **trước** code; CI chặn spec sai và API lệch spec.
**Demo khi xong:** Sửa một field trong spec mà không sửa code → contract test đỏ; frontend dùng kiểu TS sinh từ spec.
**Ghi chú:** Làm trước tiên vì từ đây mọi endpoint mới đều đi theo quy trình API-first (ADR-0006).
**Tiến độ:** M2-01 ✅ (bắt đầu và xong 09/12/2026). M2-02a ✅ (09/12/2026). M2-02b ✅ (09/12/2026). M2-02c ✅ (09/12/2026): **M2.1 xong**.
**Planning M2-02 (09/12/2026, G2.05 §11.1):** ước lượng lại từ 3 lên ~6 SP: thật ra là hai việc độc lập, và contract test có ẩn số (thư viện kiểm MockMvc phổ biến chủ yếu hỗ trợ OpenAPI 3.0, spec dùng 3.1). Tách theo SPIDR thành 02a (Interfaces), 02b (Spike → Paths), 02c (quyết định Swagger UI còn treo).
**Kết quả spike M2-02b (09/12/2026):** loại `swagger-request-validator-mockmvc` (Atlassian): nó cần swagger-core 2.x (Jackson 2), còn springdoc 3.x kéo swagger-core 3.0 (Jackson 3), chạy là `NoSuchMethodError`. Chọn `networknt/json-schema-validator` 3.x: có sẵn dialect OpenAPI 3.1 (JSON Schema 2020-12), dựng trên Jackson 3 như Boot 4. Phần tìm operation theo path/method/status (~150 dòng) tự viết. Không vượt 3 SP.

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-01 | `docs/api/openapi.yaml`, kể cả spec bù cho `/categories/tree`. Lint spec, chặn thay đổi phá vỡ trong CI | G4.02, ADR-0006 | 3 |
| M2-02a | Frontend gọi API bằng client có kiểu sinh từ spec (`openapi-typescript` + `openapi-fetch`); bỏ kiểu viết tay; CI chặn khi spec đổi mà chưa sinh lại kiểu | G4.02, ADR-0006 | 2 |
| M2-02b | Spike ≤ 2 giờ chọn thư viện kiểm OpenAPI 3.1, rồi contract test: mọi response trong IT (200 và Problem) được validate theo `openapi.yaml` | G5.04, ADR-0006 | 3 |
| M2-02c | Swagger UI hiển thị `openapi.yaml` thay cho spec springdoc tự sinh, chỉ còn một spec | G4.02 §5 | 1 |

### 4.2 M2.2: Admin tạo và đăng bán sản phẩm (lõi domain đầu tiên) (24 SP, ước lượng lại từ 16)

**Mục tiêu:** Admin tạo được sản phẩm nháp, đặt giá và lịch sale, đăng bán; sửa được cây danh mục. Có ~120 mẫu sản phẩm seed.
**Demo khi xong:** Vào `/admin` (basic auth) → tạo "Samba OG" 2 màu, mỗi màu vài size → đăng bán khi chưa có ảnh thì bị từ chối với mã `CATALOG_PRODUCT_NOT_PUBLISHABLE` → thêm ảnh rồi đăng được.
**Ghi chú:** Nhiều ẩn số nhất: lần đầu có aggregate, JPA, `Money`, `DomainException`, `Clock`, test domain ≥ 90%. Làm sớm để lộ rủi ro sớm.
**Planning M2.2 (10/12/2026, G2.05 §11.1):**
- Năng lực: M2.1 (9 SP) xong trong ~2 ngày, nhưng toàn là công cụ và cấu hình. M2.2 có nhiều việc làm lần đầu nên **không** dùng con số đó để dự báo.
- Ước lượng lại 16 → 24 SP. M2-03 (5 SP) thật ra gồm ba việc: tạo sản phẩm rỗng, thêm Article/SellableUnit, và trang admin (phần bị bỏ sót). Tách theo SPIDR: **D**ata (03a sản phẩm rỗng → 03b có Article), **I**nterfaces (API trước, UI ở 23), **R**ules (06a sửa cây → 06b gán sản phẩm).
- Từ 03a tới 07 chỉ làm API; admin dùng Swagger UI `/docs/` (Try it out) để demo. Mỗi story bắt đầu bằng PR sửa `openapi.yaml` (G4.02 §5.3).
- Thứ tự: 03a → 03b → 04 → 05; 06a → 06b → 07 (seed cần danh mục và Article); 23 cuối cùng (mã 23 vì M2-08 đã là PLP). Nhánh nào sống quá 3 ngày (ADR-0001) thì báo sớm và tách tiếp.

**Tiến độ:** M2-03a ✅ (10/12/2026).

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-03a | API tạo sản phẩm nháp `POST /api/v1/admin/products` và xem `GET …/{id}`. Lần đầu có aggregate `ProductModel`, `DomainException` → Problem 404/409/422, `Clock`, entity JPA tách khỏi domain, Flyway `product_model`; Nginx basic auth cho `/api/v1/admin/` | ADM-01, ADM-15 | 5 |
| M2-03b | Thêm Article (màu, `listPrice` là `Money`, URL ảnh) và SellableUnit (size → `Sku`) vào bản nháp; trùng mã → 409 `CATALOG_DUPLICATE_SKU` | ADM-01, ADR-0007 | 3 |
| M2-04 | Đăng bán sản phẩm: `ProductModel.publish(now)` giữ luật (đang `DRAFT`, ≥ 1 Article có giá và ≥ 1 ảnh); phát `ProductPublished` | ADM-01 | 3 |
| M2-05 | Giá niêm yết và lịch giá sale (`Sale`: `price < listPrice`, `startsAt < endsAt`; `effectivePrice(at)`) | ADM-04, PRM-01 | 3 |
| M2-06a | Admin sửa cây danh mục: sắp xếp, ẩn/hiện, tối đa 4 cấp, không có vòng (`CategoryTree`) | ADM-02, NAV-05 | 3 |
| M2-06b | Gán sản phẩm vào danh mục (`product_category`) | ADM-02 | 2 |
| M2-07 | Seed ~120 mẫu sản phẩm có ảnh (URL ảnh tĩnh; upload ảnh ADM-13 là P1, để sau) | — | 2 |
| M2-23 | Trang `/admin` tối giản (Next.js, sau basic auth): danh sách, tạo sản phẩm, thêm Article, đăng bán | ADM-01, ADM-15 | 3 |

### 4.3 M2.3: Trang danh mục (PLP) và Outlet (17 SP)

**Mục tiêu:** Bấm một mục trong menu → thấy lưới sản phẩm thật, lọc, sắp xếp, phân trang, số đếm cho từng bộ lọc.
**Demo khi xong:** `/nam/giay` hiện lưới 48 thẻ; lọc size UK 8 + màu đen, URL đổi theo; copy URL sang tab khác vẫn ra đúng kết quả.
**Ghi chú:** Lần đầu cần index thật: đo `EXPLAIN ANALYZE` trước và sau.

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-08 | PLP cơ bản: read model `article_tile`, `GET /products` theo danh mục, thẻ sản phẩm, tổng số, phân trang 48 | PLP-01..05, 13 | 5 |
| M2-09 | PLP lọc và sắp xếp, trạng thái nằm trên URL, drawer có chip gỡ lọc | PLP-06..08, 10 | 5 |
| M2-10 | Facet count (`GROUP BY`), làm mờ giá trị cho 0 kết quả; index + `EXPLAIN ANALYZE` | PLP-09, G4.04–05 | 5 |
| M2-11 | Outlet: danh mục ảo gồm Article đang sale | PRM-05 | 2 |

### 4.4 M2.4: Trang chi tiết sản phẩm (PDP) và review (15 SP)

**Mục tiêu:** Bấm một thẻ sản phẩm → trang chi tiết đầy đủ: ảnh, màu, size, mô tả, gợi ý, review.
**Demo khi xong:** Đổi màu thì URL đổi; size hết hàng bị gạch; lọc review 5 sao.
**Ghi chú:** Nút "Thêm vào giỏ" chỉ hiển thị, M3 mới hoạt động.

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-12 | PDP: URL `/{slug}/{articleCode}.html`, gallery, badge, giá, đổi màu đổi URL, accordion mô tả | PDP-01..05, 15 | 5 |
| M2-13 | PDP: lưới size (gạch size hết, "Sắp hết hàng"), link bảng size, USP, ghi chú `PromotionExcluded`; nút Thêm vào giỏ / ♥ chỉ hiển thị, hoạt động từ M3 | PDP-06, 07, 09, 10, 12 | 3 |
| M2-14 | Carousel "Bạn có thể sẽ thích" | PDP-18 | 2 |
| M2-15 | Review (đọc): tổng quan, phân bố sao, lọc, sắp xếp, phân trang 10; seed review | REV-01, 04..06 | 5 |

### 4.5 M2.5: Tìm kiếm và trang chủ (14 SP)

**Mục tiêu:** Khách tìm được sản phẩm bằng tiếng Việt không dấu; trang chủ có nội dung thật thay cho hero tạm của M1.
**Demo khi xong:** Gõ "giay chay" → gợi ý trong < 100 ms → Enter ra trang kết quả có bộ lọc như PLP.
**Ghi chú:** Tìm kiếm bằng PostgreSQL FTS + trigram, chưa dùng OpenSearch (ADR-0009).

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-16 | Tìm kiếm: ô trên header, trang kết quả dùng chung PLP, không phân biệt dấu (FTS + `unaccent`) | SRCH-01, 03, 04 | 5 |
| M2-17 | Gợi ý theo tiền tố < 100 ms (trigram) | SRCH-02, US-07 | 3 |
| M2-18 | Trang chủ: hero, carousel theo tab, khối chiến dịch, What's Hot, lối tắt danh mục | HOME-01..03, 06, 07 | 5 |
| M2-19 | Trang 404 có carousel "Bán chạy" | UTL-01 | 1 |

### 4.6 M2.6: Hiệu năng và bằng chứng (10 SP)

**Mục tiêu:** Có số đo chứng minh PLP đạt p95 < 200 ms và các câu chuyện phỏng vấn (N+1, dirty checking, cache-aside) có code và test làm bằng chứng.
**Demo khi xong:** Báo cáo k6, query plan trước/sau, test đếm số câu SQL; cập nhật `docs/interview/`.
**Ghi chú:** Đóng M2: tag `v0.2.0`.

| ID | Story | SRS / bài | SP |
|---|---|---|---|
| M2-20 | Redis cache-aside cho PDP và cây danh mục; xóa cache khi `ProductPublished` / `ArticlePriceChanged` | G4.10 | 5 |
| M2-21 | Góc phỏng vấn: bản N+1 cố ý + test đếm số câu SQL rồi sửa; test dirty checking | G4.04, G4.03 | 3 |
| M2-22 | Bằng chứng: k6 smoke 50 rps, p95 `GET /products` < 200 ms; query plan trước/sau | G5.04, G4.05 | 2 |

## 5. M3: Giỏ hàng, wishlist, khuyến mãi (ước lượng thô, 31 SP)

| ID | Story | SRS | SP |
|---|---|---|---|
| M3-01 | Thêm vào giỏ + popup xác nhận; tối đa 5/SKU, 20/giỏ; badge giỏ hàng | CART-01, 10, PDP-09, US-01 | 5 |
| M3-02 | Trang giỏ: sửa size, số lượng, xóa; giỏ trống | CART-02, 06 | 3 |
| M3-03 | Tóm tắt giỏ; kiểm lại giá và tồn kho mỗi lần mở giỏ | CART-03, 09 | 3 |
| M3-04 | Lưu giỏ khách vãng lai 30 ngày | CART-08 (phần khách) | 3 |
| M3-05 | `Voucher.evaluate` viết bằng TDD từ bảng US-02; `sealed interface DiscountRule` | PRM-02, 06, BR-02, US-02 | 5 |
| M3-06 | Nhập voucher trên giỏ, báo lỗi cụ thể, tôn trọng `PromotionExcluded` | CART-04, PRM-03, BR-10 | 3 |
| M3-07 | Tách `DiscountAllocation` (refactoring) khi có luật phân bổ | BR-14, G1.09 | 3 |
| M3-08 | "Mua thêm X₫ để được miễn phí vận chuyển" | CART-05 | 1 |
| M3-09 | Wishlist: ♥ trên thẻ và PDP, lưu ở trình duyệt, trang /wishlists | WISH-01, 02 (phần khách), 03 | 5 |

## 6. M4: Tài khoản, checkout COD, tồn kho, đơn hàng (ước lượng thô, 55 SP)

| ID | Story | SRS | SP |
|---|---|---|---|
| M4-01 | Đăng ký, đăng nhập email; Argon2id; JWT access 15 phút | ACC-01 | 5 |
| M4-02 | Refresh token xoay vòng | ACC-01, NFR-06 | 3 |
| M4-03 | Xác minh email, quên mật khẩu (link một lần, 30 phút) | ACC-02 | 3 |
| M4-04 | Khóa tạm sau 5 lần sai trong 15 phút | ACC-06 | 2 |
| M4-05 | Hồ sơ + sổ địa chỉ Tỉnh → Phường | ACC-03, ADR-0008 | 5 |
| M4-06 | Gộp giỏ và wishlist khi đăng nhập | CART-08, WISH-02 | 3 |
| M4-07 | Tồn kho: `onHand` / `reserved` / `available`, admin điều chỉnh có lý do, `@Version` | ADM-03 | 3 |
| M4-08 | Checkout: thông tin giao hàng, phương thức giao, đồng ý điều khoản, guest | CHK-01..03, 07 | 5 |
| M4-09 | Đặt COD: một transaction cục bộ, giữ tồn kho bằng UPDATE có điều kiện, trang xác nhận | CHK-04, 06, BR-04, US-03, ADR-0004/0005 | 5 |
| M4-10 | Giá đổi so với lúc vào giỏ thì báo và bắt xác nhận lại | CHK-08 | 2 |
| M4-11 | `Idempotency-Key` cho `POST /orders` | CHK-09, G4.12 | 3 |
| M4-12 | Máy trạng thái đơn; "Đơn hàng của tôi" | ORD-02, 03, BR-18 | 3 |
| M4-13 | Khách tự hủy; hệ thống tự hủy và trả tồn kho | ORD-14, 06 | 3 |
| M4-14 | Test đồng thời: lost update, deadlock, các bẫy `@Transactional` | US-05, G4.06–07 | 3 |
| M4-15 | Benchmark optimistic / pessimistic / conditional update sau cùng một port; k6 100 VU | US-05, NFR-03 | 5 |
| M4-16 | `/admin` chỉ cho vai trò `ADMIN` (thay basic auth) | ADM-15 | 2 |

## 7. M5: Thanh toán, sau mua, go-live (ước lượng thô, 69 SP)

| ID | Story | SRS | SP |
|---|---|---|---|
| M5-01 | Chuyển sang VNPay, nhận return URL; `PaymentGateway` có `CodGateway`, `VnpayGateway` | PAY-01, NFR-12 | 5 |
| M5-02 | IPN: kiểm checksum trước khi parse, idempotent theo mã giao dịch | PAY-02, 03, US-04 | 5 |
| M5-03 | Không có IPN thì hỏi trạng thái; IPN đến muộn thì hoàn tiền; job hết hạn `SKIP LOCKED` | PAY-04 | 5 |
| M5-04 | Timeout, retry, circuit breaker khi gọi VNPay | G9.04 | 2 |
| M5-05 | Tra đơn không cần đăng nhập | ORD-01 | 2 |
| M5-06 | Yêu cầu trả hàng trong 30 ngày, kiểm điều kiện | ORD-07, 08, US-06 | 5 |
| M5-07 | QA hàng trả, hoàn tiền (gồm form tài khoản ngân hàng cho COD) | ORD-09, 10 | 5 |
| M5-08 | Email giao dịch qua module `notification` nghe integration event | ORD-13 | 5 |
| M5-09 | Admin đơn hàng: tìm, xem, hủy, xác nhận | ADM-05 | 3 |
| M5-10 | Admin voucher: tạo, tạm dừng, xem lượt dùng | ADM-06 | 3 |
| M5-11 | Trung tâm trợ giúp + bảng size | HLP-01..05 | 5 |
| M5-12 | Trang tĩnh, chính sách, footer pháp lý | HLP-07, LEG-01..03 | 3 |
| M5-13 | sitemap.xml, robots.txt, canonical, OG | SEO-02 | 2 |
| M5-14 | Banner cookie consent | NAV-11 | 2 |
| M5-15 | Script ma trận truy vết (ID SRS chưa có test) chạy trong CI | G2.04 | 2 |
| M5-16 | CD lần đầu: đẩy image lên GHCR, deploy tự động lên staging, smoke test | G6.02, G6.04 | 5 |
| M5-17 | Production: blue-green, migration expand/contract, diễn tập rollback < 5 phút | G6.06, NFR-13 | 5 |
| M5-18 | Test plan go-live + E2E US-01..07 trên staging | G5.06 | 5 |

## 8. Đo velocity và dự báo

| Mốc | Tổng SP | Trạng thái |
|---|---|---|
| M1 | 27 | ✅ (không đo velocity) |
| M2 | 89 (6 phần: 9 + 24 + 17 + 15 + 14 + 10; M2.1 ước lượng lại 6 → 9, M2.2 16 → 24) | Đang làm, M2.1 ✅, M2.2 |
| M3 | 31 | Thô |
| M4 | 55 | Thô |
| M5 | 69 | Thô |

- Từ M2, mỗi story ghi **ngày bắt đầu và ngày xong** (trên issue hoặc ngay trong bảng này). Cuối mỗi tuần cộng số SP đã đạt DoD (G2.05 §6.1, §11.2).
- Sau 3 tuần có số liệu thật thì mới trả lời câu "M2 bao giờ xong?", và trả lời bằng **khoảng + độ tin cậy + giả định** (Monte Carlo, G2.05 §8.4, §9). Velocity là công cụ lập kế hoạch, không phải chỉ tiêu (G2.05 §12).
- Hết mỗi mốc thì xem story nào lệch nhiều nhất so với ước lượng và vì sao, rồi chỉnh lại bảng tham chiếu ở mục 2 nếu cần.
