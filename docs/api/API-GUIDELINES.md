# API Guidelines — STRIDE REST API

> Áp dụng cho mọi endpoint. Căn cứ: bài [G4.01 REST](../../../LearningSE/Lessons/gd4-backend/01-rest-api.md), [G4.02 OpenAPI](../../../LearningSE/Lessons/gd4-backend/02-openapi-grpc-graphql.md), [G4.12 Idempotency](../../../LearningSE/Lessons/gd4-backend/12-idempotency-retry.md).
> Hợp đồng chính thức (từ M2): `docs/api/openapi.yaml`, viết **trước** khi code (API-first, [ADR-0006](../architecture/adr/0006-api-first-nextjs.md)). CI lint spec theo tài liệu này, chặn thay đổi phá tương thích, và chạy contract test để code khớp spec. Frontend sinh kiểu TypeScript từ chính file này. Swagger UI cũng hiển thị chính file này (`/docs/`), nên chỉ có **một** spec.

## 1. URL & phiên bản
- Gốc: `/api/v1/…`. Phiên bản ở URL; chỉ tăng `v2` khi có thay đổi phá tương thích.
- Tài nguyên là danh từ số nhiều, kebab-case: `/api/v1/orders`, `/api/v1/return-requests`.
- Hành động không phải CRUD → mô hình hóa thành tài nguyên con: `POST /orders/{id}/cancellation`, `POST /carts/me/voucher`.
- Admin tách tiền tố: `/api/v1/admin/products`.
- Định danh: UUID trong path; mã hiển thị (`ST-2612-000123`) chỉ dùng để tra cứu: `POST /order-lookups` với `{number, email}` trong body (không đặt email trên URL, §8).

## 2. Phương thức & mã trạng thái
| Hành động | Phương thức | Thành công |
|---|---|---|
| Đọc | `GET` | 200 |
| Tạo | `POST` | 201 + header `Location` |
| Thay toàn bộ / sửa một phần | `PUT` / `PATCH` | 200 |
| Xóa | `DELETE` | 204 |
| Hành động bất đồng bộ | `POST` | 202 |

| Lỗi | Khi nào |
|---|---|
| 400 `VALIDATION_ERROR` | Sai hình dạng dữ liệu (thiếu field, sai định dạng) |
| 401 / 403 | Chưa đăng nhập / không có quyền |
| 404 | Không có, **hoặc không thuộc về người gọi** (không làm lộ sự tồn tại) |
| 409 | Xung đột: optimistic lock, trùng, sai trạng thái |
| 422 | Vi phạm luật nghiệp vụ (hết hàng, voucher hết hạn…) |
| 429 | Vượt rate limit (kèm `Retry-After`) |
| 500 | Lỗi không mong đợi (không lộ stack trace) |

## 3. Body thành công
```json
// một đối tượng
{ "data": { "id": "0193…", "number": "ST-2612-000123", "status": "CONFIRMED", "total": 1669000 } }

// danh sách có phân trang (page bắt đầu từ 1)
{ "data": [ … ], "page": { "number": 1, "size": 48, "totalElements": 1868, "totalPages": 39 } }
```
- JSON dùng camelCase; thời gian ISO-8601 UTC (`2026-12-09T11:50:29Z`); tiền là **số nguyên VND**; enum là chuỗi UPPER_SNAKE.
- Không trả `null` cho mảng: trả `[]`.

## 4. Lỗi: RFC 9457 Problem Details
```json
HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json
{
  "type": "https://docs.stride.example/errors/promotion-min-order-not-met",
  "title": "Đơn hàng chưa đạt giá trị tối thiểu",
  "status": 422,
  "detail": "Cần thêm 100.000₫ (không tính sản phẩm không áp dụng khuyến mãi).",
  "instance": "/api/v1/carts/me/voucher",
  "code": "PROMOTION_MIN_ORDER_NOT_MET",
  "traceId": "4bf92f3577b34da6"
}
```
- `code` là ổn định, client rẽ nhánh theo `code`; không rẽ nhánh theo `detail`.
- `title` luôn là tiếng Việt, hiện được cho người dùng, kể cả lỗi do framework sinh (400, 404 URL lạ, 405…). `detail` của lỗi framework và `invalidParams.reason` là gợi ý kỹ thuật cho lập trình viên, giữ nguyên câu của Spring (tiếng Anh).
- Lỗi validation có thêm `"invalidParams": [{ "name": "phone", "reason": "phải là số điện thoại Việt Nam" }]`.
- Bảng `ErrorCategory → HTTP`: VALIDATION→400, NOT_FOUND→404, CONFLICT→409, BUSINESS_RULE→422. Chỉ `platform.web` biết bảng này.

## 5. Phân trang, lọc, sắp xếp
- Phân trang theo offset: `?page=1&size=48` (size ≤ 100). Ở M8, danh sách đơn của admin chuyển sang phân trang bằng cursor (`?after=…`).
- Lọc: `?gender=MEN&category=running&size=8UK&size=9UK&priceMin=1000000&priceMax=3000000&onSale=true`.
- Sắp xếp: `?sort=price,asc` | `newest` | `bestSelling` | `relevance`.
- Facet đi kèm kết quả PLP: `"facets": { "size": [{ "value": "8UK", "count": 120 }], … }`.

## 6. Idempotency
- Bắt buộc với `POST /orders`, `POST /payments/*`, `POST /refunds`: header `Idempotency-Key: <UUID>`.
- Cùng key + cùng body → trả **đúng response cũ**. Cùng key + body khác → `409 ORDERING_IDEMPOTENCY_KEY_REUSED`. Key được giữ 24 giờ.
- Key được ghi **trong cùng transaction** với đơn (`INSERT … ON CONFLICT DO NOTHING`): hai request cùng key đến đồng thời thì request sau chờ request trước commit rồi trả về kết quả của nó. Request thất bại (ví dụ 422 hết hàng) bị rollback cả key, nên client được thử lại với cùng key.
- Webhook/IPN: idempotent theo mã giao dịch của bên gửi.

## 7. Đồng thời
- Tài nguyên sửa được trả `ETag` (từ `version`); `PATCH`/`PUT` gửi `If-Match` → sai version thì `412`. (Admin, P1.)

## 8. Bảo mật (M4; Google OIDC và RBAC ở M7)
- Access JWT (15 phút) và refresh token (xoay vòng) nằm trong cookie `__Host-` với `HttpOnly; Secure`, không để JavaScript đọc được. Dùng cookie thay cho header `Authorization` vì Next.js render phía server cần gửi kèm danh tính, và Nginx giúp web và API chung một domain.
- Chống CSRF: `SameSite=Lax` + CSRF token của Spring Security (cookie `XSRF-TOKEN`, header `X-XSRF-TOKEN`) cho mọi request thay đổi dữ liệu.
- Khách vãng lai: cookie `guest_token` (ngẫu nhiên, `HttpOnly`) để định danh giỏ hàng và wishlist.
- Webhook: kiểm chữ ký **trước** khi parse; chỉ chấp nhận từ danh sách IP cho phép nếu nhà cung cấp có công bố.
- Không bao giờ đặt PII trên URL (email trong lookup gửi bằng `POST /order-lookups`).

## 9. Bảng endpoint P0 (rút gọn)

| Endpoint | Use case | ID SRS |
|---|---|---|
| `GET /api/v1/categories/tree` | Menu | NAV-04 |
| `GET /api/v1/products?…` | PLP + facet | PLP-03..10 |
| `GET /api/v1/search/suggestions?q=` | Gợi ý tìm kiếm | SRCH-02 |
| `GET /api/v1/articles/{code}` | PDP | PDP-01..15 |
| `GET /api/v1/articles/{code}/reviews?…` | Review | REV-01..06 |
| `GET/PUT/DELETE /api/v1/carts/me/lines/{sku}` | Giỏ hàng | CART-02, CART-10 |
| `PUT/DELETE /api/v1/carts/me/voucher` | Voucher | CART-04 |
| `POST /api/v1/auth/registrations` · `POST /auth/sessions` · `POST /auth/sessions/refresh` · `DELETE /auth/sessions` | Đăng ký, đăng nhập, làm mới, đăng xuất | ACC-01, ACC-06 |
| `GET /api/v1/me/orders` · `GET /api/v1/me/orders/{id}` | Đơn hàng của tôi | ORD-02 |
| `POST /api/v1/orders` | Đặt hàng; trả `nextAction` (chuyển sang VNPay hoặc không) | CHK-*, US-03, US-04 |
| `POST /api/v1/orders/{id}/cancellation` | Hủy đơn | ORD-14 |
| `POST /api/v1/order-lookups` | Tra đơn cho khách vãng lai | ORD-01 |
| `POST /api/v1/return-requests` | Trả hàng | ORD-07 |
| `GET /api/v1/payments/vnpay/return` · `GET /api/v1/payments/vnpay/ipn` | Callback VNPay | PAY-01..03 |
| `PUT/DELETE /api/v1/wishlists/me/articles/{code}` | Wishlist | WISH-01 |
| `POST /api/v1/admin/products` · `POST …/{id}/publication` | Quản trị sản phẩm | ADM-01 |
| `POST /api/v1/admin/stock-items/{sku}/adjustments` | Điều chỉnh kho | ADM-03 |

## 10. Hợp đồng OpenAPI và kiểm tra tự động
- **Một file**, [`openapi.yaml`](openapi.yaml), OpenAPI **3.1.0** (G4.02 §11.1). `info.version` là phiên bản của hợp đồng: MAJOR theo URL (`/api/v1`), MINOR tăng khi thêm endpoint hoặc field tùy chọn.
- **Thứ tự làm một endpoint** (G4.02 §5.3): sửa spec trước → commit riêng để review ở vai người dùng API → `cd frontend && npm run api:types` (sinh lại `src/shared/api/schema.d.ts`) → code → contract test.
- **Frontend** gọi API qua `api` trong `shared/api/http.ts` (`openapi-fetch`), kiểu lấy từ `schema.d.ts`: gọi sai path hay đọc field không có trong spec thì `npm run typecheck` đỏ. `schema.d.ts` được commit (image frontend chỉ thấy thư mục `frontend/`); CI sinh lại và báo đỏ nếu khác.
- **Lint** bằng Spectral với bộ luật [`.spectral.yaml`](.spectral.yaml): luật OpenAPI có sẵn + luật của tài liệu này. Cảnh báo cũng làm CI đỏ.

| Luật | Kiểm gì | Mục |
|---|---|---|
| `operation-operationId`, `operation-tags` | Operation nào cũng có `operationId` (tên hàm của client TS) và `tags` | G4.02 §11.1 #6 |
| `stride-paths-kebab-case` | Path là kebab-case, tham số `{camelCase}` | §1 |
| `stride-properties-camel-case` | Field JSON là camelCase | §3 |
| `stride-success-has-data-envelope` | Body JSON thành công có `data` bắt buộc | §3 |
| `stride-errors-are-problem-details` | Mọi response 4xx/5xx là `application/problem+json` | §4 |

- **Chặn thay đổi phá vỡ** bằng oasdiff: trên PR, CI so spec của nhánh với spec của nhánh đích; lỗi mức `ERR` (xóa endpoint, xóa field response, thêm field request bắt buộc…) làm CI đỏ. Phá vỡ có chủ đích thì làm `/api/v2`, không sửa `v1`.
- **Contract test** (M2-02b, G5.04 §7): **mọi** request MockMvc trong mọi test được kiểm theo spec, test không cần gọi gì thêm (`OpenApiContractConfiguration`, nạp qua file `.imports` của `@AutoConfigureMockMvc`). Chỉ kiểm **hình dạng**, giá trị để test gửi request tự kiểm (G5.04 §7.2):
  - Path và method có trong spec: status phải được khai báo cho operation đó, content type khớp, body khớp JSON Schema (kể cả `format` như `uuid`), header đã khai báo mà có mặt thì khớp schema.
  - Path hoặc method không có trong spec (404, 405…): phải là lỗi `application/problem+json` khớp schema `Problem`. Trả 2xx ở path chưa có spec là đỏ: viết spec trước.
  - Thư viện: `networknt/json-schema-validator` với dialect OpenAPI 3.1. Lý do không dùng validator MockMvc của Atlassian: [BACKLOG §4.1](../roadmap/BACKLOG.md).
- **Không** đặt `additionalProperties: false` ở schema response: làm vậy là cấm thêm field về sau (G4.02 §3.2).
- **Xem spec** bằng Swagger UI (M2-02c), container `api-docs` trong compose đọc thẳng `openapi.yaml`: `http://localhost:8081/docs/` khi dev, `http://localhost:8000/docs/` qua Nginx (cùng origin với `/api/` nên **Try it out** gọi được API thật). Backend không sinh spec (đã bỏ springdoc): spec sinh từ code là code-first và thiếu lỗi, header, ràng buộc (G4.02 §5.2).
