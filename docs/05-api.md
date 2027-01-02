# 05. API

| Trạng thái | Cập nhật   |
| ---------- | ---------- |
| Đã duyệt   | 2026-12-30 |

REST, JSON, tiền tố `/api/v1`. Hình dạng chính xác của đầu vào nằm ở Zod schema trong code. Tài liệu này giữ **quy ước** và **danh sách endpoint**, là thứ không nên đổi tuỳ tiện.

## 1. Quy ước

| Chủ đề              | Quy ước                                                                                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL                 | Danh từ số nhiều, `kebab-case`: `/products`, `/order-items`. Hành động không phải CRUD dùng danh từ con: `POST /orders/{code}/cancellation`                                                                             |
| Trường JSON         | `camelCase`                                                                                                                                                                                                             |
| Định danh trong URL | Dùng định danh "người đọc được" khi có: `slug`, `styleCode`, mã đơn `code`. Trang quản trị dùng `id`                                                                                                                    |
| Tiền                | Số nguyên VND: `"price": 3290000` (BR-01). Không gửi chuỗi đã định dạng                                                                                                                                                 |
| Thời gian           | ISO 8601 UTC: `"2026-12-22T08:30:00.000Z"`                                                                                                                                                                              |
| Dạng phản hồi       | Danh sách bọc trong `{ "data": [...] }`, có phân trang thì thêm `meta`. Một tài nguyên trả object trần, không bọc                                                                                                       |
| Phân trang          | `?page=1&limit=24` (limit tối đa 48). Phản hồi: `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`                                                                                                 |
| Lọc nhiều giá trị   | Lặp tham số, giá trị cách nhau bằng dấu phẩy: `?color=BLACK,WHITE&size=42,42.5`                                                                                                                                         |
| Sắp xếp             | `?sort=featured                                                                                                                                                                                                         | newest | price_asc | price_desc | bestselling` |
| Xác thực            | `Authorization: Bearer <accessToken>`; refresh token chỉ nằm trong cookie `stride_rt` (path `/api/v1/auth`)                                                                                                             |
| Idempotency         | `POST /orders` **bắt buộc** header `Idempotency-Key` (UUID do client sinh mỗi lần mở trang thanh toán)                                                                                                                  |
| Truy vết            | Client có thể gửi `X-Request-Id`; server luôn trả `X-Request-Id`                                                                                                                                                        |
| Phiên bản           | Thay đổi phá vỡ tương thích → `/api/v2`. Thêm trường mới không tính là phá vỡ: client phải bỏ qua trường lạ. Hiện chỉ có web trong repo gọi API, nên thay đổi phá vỡ vẫn ở `/api/v1`, miễn sửa web cùng PR và bản cũ chịu được trong lúc deploy |

[`openapi.json`](openapi.json) là bản máy đọc được, sinh từ router và schema Zod: mọi route cùng đầu vào của nó (phản hồi chưa có schema). Thêm route thì khai đầu vào trong `modules/<module>/http/<module>.docs.ts`, rồi chạy `pnpm --filter api exec vitest run openapi -u`; thiếu một trong hai thì test đỏ. Tài liệu này giải thích luật và lỗi.

## 2. Mã trạng thái HTTP

| Mã  | Khi nào                                                                                                                                                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 200 | Đọc, cập nhật thành công; replay idempotency                                                                                                                                                                                        |
| 201 | Tạo mới                                                                                                                                                                                                                             |
| 204 | Xoá thành công, không có nội dung                                                                                                                                                                                                   |
| 400 | Dữ liệu sai định dạng (`VALIDATION_ERROR`)                                                                                                                                                                                          |
| 401 | Chưa đăng nhập, token hết hạn hoặc không hợp lệ (`UNAUTHENTICATED`)                                                                                                                                                                 |
| 403 | Đã đăng nhập nhưng không đủ quyền (`FORBIDDEN`)                                                                                                                                                                                     |
| 404 | Không có, hoặc không thuộc về bạn (FR-ORD-09)                                                                                                                                                                                       |
| 409 | Xung đột với trạng thái hiện tại: hết hàng, đổi giá, sai trạng thái, sai version                                                                                                                                                    |
| 422 | Đúng định dạng nhưng vi phạm luật nghiệp vụ (ví dụ `CART_FULL`, `INVALID_QUANTITY`)                                                                                                                                                 |
| 413 | Body lớn hơn 100 KB (`PAYLOAD_TOO_LARGE`)                                                                                                                                                                                           |
| 429 | Quá giới hạn tần suất                                                                                                                                                                                                               |
| 500 | Lỗi không lường trước. Không trả chi tiết; tra theo `requestId`                                                                                                                                                                     |
| 503 | Chưa sẵn sàng: database không trả lời ở `/readyz`, hoặc database không dùng được lúc này: mất kết nối, deadlock, không kịp có kết nối, chờ khoá quá 10 giây hay một câu chạy quá 15 giây (`SERVICE_UNAVAILABLE`, kèm `Retry-After`) |

`Cache-Control`: mọi phản hồi dưới `/api/v1` là `private, no-store`, trừ phản hồi 200 của các route danh mục có cache ([ADR-0023](adr/0023-cache-danh-muc-tren-redis-rieng.md)) là `public, no-cache`: được giữ nhưng phải hỏi lại bằng `ETag` trước khi dùng.

## 3. Phản hồi lỗi

Theo **RFC 9457 Problem Details**, `Content-Type: application/problem+json`:

```json
{
  "type": "https://stride.local/errors/out-of-stock",
  "title": "Một số sản phẩm không đủ hàng",
  "status": 409,
  "code": "OUT_OF_STOCK",
  "detail": "Size 42 của Stride Pace Runner 2 (Đen/Trắng) chỉ còn 1.",
  "requestId": "01JFX3…",
  "errors": [{ "skuId": "…", "requested": 2, "available": 1 }]
}
```

Client **dựa vào `code`**, không dựa vào `title` hay `detail` (hai trường này để hiển thị, có thể đổi câu chữ).

| `code`                                                            | HTTP | Nguồn                                                                                          |
| ----------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`                                                | 400  | Zod; `errors[]` gồm `{ path, message }`. Cả body không phải JSON hợp lệ                        |
| `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `TOKEN_REUSED`          | 401  | FR-AUTH-03, 04                                                                                 |
| `TWO_FACTOR_REQUIRED`, `TWO_FACTOR_INVALID`                       | 401  | FR-AUTH-16                                                                                     |
| `TWO_FACTOR_SETUP_REQUIRED`                                       | 403  | FR-AUTH-17                                                                                     |
| `ACCOUNT_LOCKED`                                                  | 403  | FR-ADM-14                                                                                      |
| `UPLOAD_UNAVAILABLE`                                              | 503  | FR-ADM-17                                                                                      |
| `FORBIDDEN`                                                       | 403  | FR-ADM                                                                                         |
| `NOT_FOUND`                                                       | 404  |                                                                                                |
| `EMAIL_TAKEN`                                                     | 409  | FR-AUTH-01                                                                                     |
| `SLUG_TAKEN`, `STYLE_CODE_TAKEN`, `SIZE_TAKEN`                    | 409  | FR-ADM-02                                                                                      |
| `PROMO_CODE_TAKEN`                                                | 409  | FR-ADM-11                                                                                      |
| `INSUFFICIENT_STOCK`                                              | 409  | FR-CART-03                                                                                     |
| `OUT_OF_STOCK`                                                    | 409  | FR-ORD-02                                                                                      |
| `PRICE_CHANGED`                                                   | 409  | FR-ORD-03                                                                                      |
| `IDEMPOTENCY_KEY_REUSED`                                          | 409  | FR-ORD-04                                                                                      |
| `ORDER_TOTAL_LIMIT`                                               | 422  | Tổng đơn vượt số tiền cột database chứa được                                                   |
| `ORDER_PENDING_LIMIT`                                             | 409  | BR-29: đã có 5 đơn COD chờ xác nhận; đơn `ONLINE` không bị chặn                                |
| `INVALID_TRANSITION`                                              | 409  | Mục 3.1 SRS                                                                                    |
| `REFUND_NOT_ALLOWED`                                              | 409  | Giao dịch không chờ hoàn: đã ghi nhận, hoặc đơn còn sống và chỉ thu một lần (BR-27)            |
| `VERSION_CONFLICT`                                                | 409  | FR-ADM-01, 03, 07, 11; đặt hàng khi giỏ đã đổi so với `expectedLines`                          |
| `ORDER_NOT_PAID`                                                  | 409  | BR-18: xác nhận đơn `ONLINE` chưa trả                                                          |
| `RETURN_NOT_ALLOWED`                                              | 409  | BR-28: đơn chưa giao, quá 30 ngày hoặc không còn món để trả                                    |
| `PAYMENT_NOT_ALLOWED`                                             | 409  | FR-PAY-05: thanh toán lại đơn đã trả, đã huỷ, đã quá hạn, không còn chờ xác nhận, hoặc đơn COD |
| `INVALID_QUANTITY`, `CART_FULL`, `CART_EMPTY`, `ITEM_UNAVAILABLE` | 422  | FR-CART, FR-ORD-07                                                                             |
| `PROMO_CODE_INVALID`                                              | 422  | Mã giảm giá không tồn tại, đã tắt, hết hạn, hết lượt hay khách đã dùng hết lượt của mình (BR-24)                                |
| `DROP_ONLY`                                                       | 409  | Phối màu đang có đợt mở bán, không mua qua giỏ (FR-DROP-02)                                    |
| `DROP_STARTED`                                                    | 409  | Xoá đợt mở bán đã mở (FR-DROP-01)                                                              |
| `DROP_NOT_OPEN`                                                   | 409  | Đợt mở bán chưa mở hoặc đã đóng (FR-DROP-03)                                                   |
| `DROP_LIMIT`                                                      | 409  | Tài khoản đã mua ở đợt này (FR-DROP-03)                                                        |
| `ADDRESS_LIMIT_REACHED`                                           | 422  | FR-AUTH-06                                                                                     |
| `FAVORITES_FULL`                                                  | 422  | FR-FAV-01, BR-22                                                                               |
| `STOCK_ALERTS_FULL`                                               | 422  | FR-NTF-05                                                                                      |
| `SIZE_IN_STOCK`                                                   | 409  | Đăng ký báo hàng cho size đang có hàng (FR-NTF-05)                                             |
| `REVIEW_NOT_ALLOWED`                                              | 403  | FR-REV-01, BR-19                                                                               |
| `PAYLOAD_TOO_LARGE`                                               | 413  | `express.json({ limit: '100kb' })`                                                             |
| `TOO_MANY_REQUESTS`                                               | 429  | NFR-05; kèm header `Retry-After`                                                               |
| `INTERNAL_ERROR`                                                  | 500  |                                                                                                |
| `ACCOUNT_IN_USE`                                                  | 409  | Xoá tài khoản khi còn đơn đang xử lý, yêu cầu trả hàng mở hay khoản chờ hoàn                   |
| `SERVICE_UNAVAILABLE`                                             | 503  | `/readyz`; database mất, bận hay huỷ câu lệnh (`Retry-After`)                                  |

## 4. Danh sách endpoint

🔓 công khai · 🔑 cần đăng nhập · 🛡️ chỉ nhân viên có quyền (SRS mục 4.5)

### 4.1. Hệ thống

| Method | Path       |     | Mô tả                                       |
| ------ | ---------- | --- | ------------------------------------------- |
| GET    | `/healthz` | 🔓  | Tiến trình còn sống (không chạm database)   |
| GET    | `/readyz`  | 🔓  | Sẵn sàng nhận request (đã kết nối database) |

Hai đường này không có tiền tố `/api/v1`, nên Nginx không chuyển ra ngoài: chỉ gọi được trong mạng của Compose.

### 4.2. Danh mục

| Method           | Path                                 |     | Mô tả                                                                                                                                                                                                                             | FR              |
| ---------------- | ------------------------------------ | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| GET              | `/api/v1/categories`                 | 🔓  | Cây danh mục                                                                                                                                                                                                                      | CAT-01          |
| GET              | `/api/v1/sports`                     | 🔓  | Danh sách môn                                                                                                                                                                                                                     | CAT-01          |
| GET              | `/api/v1/products`                   | 🔓  | Danh sách thẻ (mỗi thẻ là một Colorway; `group=product` thì mỗi Product một thẻ, `meta.total` và facets đếm theo Product). Query: `group, gender, category, sport, size, color, minPrice, maxPrice, onSale, q, sort, page, limit` | CAT-02 → 06, 09 |
| GET              | `/api/v1/products/{slug}`            | 🔓  | Chi tiết sản phẩm, mọi phối màu, size và trạng thái kho                                                                                                                                                                           | CAT-07, 08      |
| GET              | `/api/v1/products/{slug}/reviews`    | 🔓  | Đánh giá đang hiện, điểm, số theo từng mức sao                                                                                                                                                                                    | REV-02 → 04     |
| GET, PUT, DELETE | `/api/v1/products/{slug}/reviews/me` | 🔑  | Đánh giá của mình                                                                                                                                                                                                                 | REV-01          |
| GET              | `/api/v1/products/facets`            | 🔓  | Số lượng theo từng giá trị bộ lọc cho bộ lọc hiện tại (để hiện "Đen (24)")                                                                                                                                                        | CAT-03          |

`GET /categories`: cây lồng nhau gồm mọi danh mục, kể cả danh mục chưa có sản phẩm; mỗi tầng xếp theo `position`, trùng thì theo tên.

```json
{
  "data": [
    {
      "id": "…",
      "name": "Giày",
      "slug": "giay",
      "children": [{ "id": "…", "name": "Chạy bộ", "slug": "giay-chay-bo", "children": [] }]
    }
  ]
}
```

`GET /sports`: `{ "data": [{ "id", "name", "slug" }] }`, xếp theo `position`.

`GET /products` _(CAT-03 → 05)_:

- Phản hồi `{ "data": [thẻ], "meta": { "page", "limit", "total", "totalPages" } }`; mặc định `page=1`, `limit=24`, `limit` ngoài 1–48 thì 400.
- `gender`, `color`: giá trị enum (`MEN`, `WOMEN`, `KIDS`, `UNISEX`; `BLACK`, `WHITE`…). `category`, `sport`: slug; `category` gồm cả danh mục con cháu. Slug không tồn tại cho kết quả rỗng, không phải lỗi.
- `gender` lọc đúng giá trị: `gender=MEN` không gồm hàng `UNISEX` (PRD Q6).
- `size` _(CAT-04)_: chỉ trả phối màu có ít nhất một SKU đúng size đó **còn hàng** (FR-CAT-04).
- `sort` _(CAT-04)_: `featured` (mặc định: `featuredRank` tăng dần, chưa xếp hạng thì xuống cuối, rồi mới nhất), `newest`, `price_asc`, `price_desc` (theo giá bán), `bestselling` (BR-26: số món đã giao trong 30 ngày, hoà thì như `featured`). Hoà thì xếp theo `id` để phân trang không lặp hay sót.
- `q` _(CAT-05, CAT-09, CAT-12, SRCH-05)_: 2–100 ký tự sau khi bỏ khoảng trắng thừa. Trước khi so, từ đồng nghĩa được đổi (`quần đùi` → `quần short`), từ thừa bị bỏ (`màu`, `cho`…), `size 42` thành điều kiện size còn hàng, `dưới 500k`, `từ 3 đến 4 triệu`, `1tr5` thành điều kiện giá bán, `nam`, `nữ`, `trẻ em` thành điều kiện giới tính (nam và nữ gồm cả `UNISEX`, hàng đúng giới đứng trước), `quần áo` và `phụ kiện` thành điều kiện danh mục. Các điều kiện này kết hợp bằng VÀ với bộ lọc khách chọn. Các từ còn lại đều phải có, không cần liền nhau, trong tên sản phẩm, tên phối màu, mã style, danh mục, danh mục cha, giới tính hoặc môn; không phân biệt hoa thường và dấu; mỗi từ so từ đầu một từ (`chay` khớp `Chạy`, `unner` không khớp `Runner`). Từ chỉ gồm chữ cái, dài từ 5, mà không phối màu nào có thì nhận từ chỉ khác một chữ: thiếu, thừa hoặc sai (`stiker` ra `Striker`). `%` và `_` được so nguyên văn. Có `q` mà `sort=featured` thì sản phẩm có nhiều từ khớp **tên** hơn đứng trước, hoà mới theo nổi bật.
- `minPrice`, `maxPrice`: số nguyên VND, so với giá bán (`salePrice` nếu có, BR-02). `onSale=true|false`.
- Tham số lạ hoặc sai kiểu: 400 `VALIDATION_ERROR`, `errors[].path` là tên tham số (`limit`, `gender.0`).
- Chỉ trả hàng đang bán (BR-13). `image` là `null` nếu phối màu chưa có ảnh.

`GET /products/{slug}` _(CAT-06)_: object chi tiết, không bọc. Sản phẩm đã ẩn hoặc không còn phối màu đang bán trả 404 `NOT_FOUND` (BR-13); slug sai định dạng trả 400. Không có trường số tồn nào (FR-CAT-08).

```json
{
  "slug": "stride-pace-runner-2-men",
  "name": "Stride Pace Runner 2",
  "description": "…",
  "gender": "MEN",
  "attributes": { "shoeHeight": "LOW" },
  "categoryPath": [
    { "name": "Giày", "slug": "giay" },
    { "name": "Chạy bộ", "slug": "giay-chay-bo" }
  ],
  "sports": [{ "name": "Chạy bộ", "slug": "chay-bo" }],
  "colorways": [
    {
      "styleCode": "SR2-001",
      "name": "Đen/Trắng",
      "colors": ["BLACK", "WHITE"],
      "price": 3290000,
      "salePrice": null,
      "discountPercent": null,
      "badges": ["NEW"],
      "isSoldOut": false,
      "hasDrop": false,
      "images": [{ "url": "https://…", "alt": "…" }],
      "sizes": [{ "skuId": "…", "size": "42", "stockStatus": "LOW_STOCK" }]
    }
  ]
}
```

Phối màu xếp theo `position`, ảnh theo `position`, size theo `sizeOrder`. `hasDrop` là `true` khi phối màu có đợt mở bán chưa kết thúc (FR-DROP-02): web chỉ gọi `GET /drops` khi có.

**Đánh giá của sản phẩm** _(REV-01)_: `GET /products/{slug}/reviews?page&limit` → cùng dạng phân trang, thêm `summary`:

```json
{
  "data": [
    { "id": "…", "author": "Nguyễn A.", "rating": 5, "comment": "Êm chân.", "createdAt": "…" }
  ],
  "meta": { "page": 1, "limit": 24, "total": 12, "totalPages": 1 },
  "summary": {
    "rating": { "average": 4.3, "count": 12 },
    "byStars": [
      { "stars": 5, "count": 7 },
      { "stars": 4, "count": 3 },
      { "stars": 3, "count": 1 },
      { "stars": 2, "count": 1 },
      { "stars": 1, "count": 0 }
    ]
  }
}
```

Chỉ đánh giá đang hiện, mới nhất trước (BR-21, FR-REV-02). `author` là họ và chữ cái đầu của tên (FR-REV-04); không có email hay id người viết. `summary.rating` cùng con số với thẻ sản phẩm, `null` khi chưa có đánh giá; `byStars` luôn đủ năm mức. Sản phẩm đã ẩn → 404.

**Đánh giá của mình** _(REV-01)_: 🔑, cùng `{slug}` với trang chi tiết.

- `GET /products/{slug}/reviews/me` → `{ "canReview": true, "review": { "rating", "comment", "isHidden", "createdAt", "updatedAt" } | null }`. `canReview`: khách có ít nhất một đơn `DELIVERED` chứa SKU của sản phẩm (BR-19); web dựa vào đây để hiện form.
- `PUT /products/{slug}/reviews/me` nhận `{ "rating": 1–5, "comment": "…" | null }` (trường lạ → 400). Chưa có thì tạo → 201, có rồi thì sửa → 200 (BR-20); trả đánh giá như trên. Nhận xét cắt khoảng trắng hai đầu, rỗng thì là `null`, tối đa 2.000 ký tự, lưu nguyên văn (không lọc HTML; client hiện dạng chữ). Chưa đủ điều kiện → 403 `REVIEW_NOT_ALLOWED`. Đánh giá nhân viên đã ẩn thì sửa xong vẫn ẩn.
- `DELETE /products/{slug}/reviews/me` → 204, kể cả khi chưa có đánh giá hay sản phẩm đã ẩn. Đánh giá đang bị ẩn thì 403 `REVIEW_NOT_ALLOWED` (BR-21).
- Sản phẩm đã ẩn hoặc không tồn tại → 404 cho `GET`, `PUT`. Điểm của sản phẩm (`rating_count`, `rating_sum`) đổi trong cùng transaction.

`GET /products/facets` _(CAT-07)_: nhận cùng bộ lọc với `GET /products` (không có `sort`, `page`, `limit`). Mỗi nhóm bỏ qua bộ lọc của chính nó (disjunctive), nên `count` của một giá trị bằng `meta.total` của danh sách khi chọn thêm giá trị đó. Chỉ trả giá trị có `count > 0`. Phản hồi là một object, không bọc.

```json
{
  "total": 42,
  "gender": [{ "value": "MEN", "count": 30 }],
  "category": [
    { "slug": "giay", "name": "Giày", "count": 35 },
    { "slug": "giay-chay-bo", "name": "Chạy bộ", "count": 20 }
  ],
  "sport": [{ "value": "chay-bo", "name": "Chạy bộ", "count": 18 }],
  "size": [{ "value": "42", "count": 25 }],
  "color": [{ "value": "BLACK", "count": 24 }],
  "onSale": 9,
  "price": { "min": 150000, "max": 4500000 }
}
```

- `category`: số của danh mục cha gồm cả danh mục con cháu; xếp theo thứ tự cây (cha trước con).
- `size`: chỉ size còn hàng, xếp theo `sizeOrder`. `price`: giá bán thấp nhất và cao nhất, bỏ qua `minPrice`/`maxPrice`; `null` nếu không có kết quả.

Ví dụ một thẻ trong `GET /products`:

```json
{
  "productSlug": "stride-pace-runner-2",
  "styleCode": "SR2-001",
  "name": "Stride Pace Runner 2",
  "colorwayName": "Đen/Trắng",
  "subtitle": "Chạy bộ · Nam",
  "image": { "url": "https://…", "alt": "Giày Stride Pace Runner 2 màu đen, nhìn nghiêng" },
  "price": 3290000,
  "salePrice": 2632000,
  "discountPercent": 20,
  "colorwayCount": 4,
  "colorways": [
    { "styleCode": "SR2-001", "image": { "url": "/catalog/SR2-001.webp", "alt": "…" } },
    { "styleCode": "SR2-002", "image": null }
  ],
  "badges": ["SALE"],
  "isSoldOut": false,
  "rating": { "average": 4.3, "count": 12 }
}
```

`colorways`: mọi phối màu đang bán của sản phẩm theo `position`, mỗi phối màu kèm ảnh đầu (chưa có ảnh thì `null`), để hiện ảnh nhỏ các màu dưới thẻ.

`rating` _(FR-REV-03)_: điểm trung bình (một chữ số thập phân) và số đánh giá đang hiện, đọc từ số giữ sẵn trên sản phẩm; chưa có đánh giá thì `null`. Thẻ ở danh sách yêu thích cũng có trường này.

### 4.3. Tài khoản

| Method        | Path                                              |             | Mô tả                                                                                                                          | FR          |
| ------------- | ------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| POST          | `/api/v1/auth/register`                           | 🔓          | Đăng ký → 201, tự đăng nhập                                                                                                    | AUTH-01     |
| POST          | `/api/v1/auth/login`                              | 🔓          | → `{ accessToken, user }` + cookie                                                                                             | AUTH-02, 03 |
| POST          | `/api/v1/auth/refresh`                            | 🔓 (cookie) | Xoay vòng token                                                                                                                | AUTH-04     |
| POST          | `/api/v1/auth/logout`                             | 🔓 (cookie) | → 204                                                                                                                          | AUTH-05     |
| POST          | `/api/v1/auth/forgot-password`                    | 🔓          | `{ email }` → 202, có tài khoản hay không                                                                                      | AUTH-11     |
| POST          | `/api/v1/auth/reset-password`                     | 🔓          | `{ token, newPassword }` → 204                                                                                                 | AUTH-11     |
| POST          | `/api/v1/auth/verify-email`                       | 🔓          | `{ token }` → 204                                                                                                              | AUTH-12     |
| POST          | `/api/v1/me/email-verification`                   | 👤          | gửi lại link xác minh → 202                                                                                                    | AUTH-12     |
| GET           | `/api/v1/me`                                      | 🔑          | Thông tin người dùng                                                                                                           |             |
| PATCH         | `/api/v1/me`                                      | 🔑          | `{ "fullName" }` → người dùng như `GET /me`                                                                                    | AUTH-09     |
| POST          | `/api/v1/me/password`                             | 🔑          | Đổi mật khẩu, thu hồi mọi phiên khác                                                                                           | AUTH-10     |
| GET           | `/api/v1/me/two-factor`                           | 🔑          | Đang bật không, còn mấy mã dự phòng                                                                                             | INF-57      |
| POST          | `/api/v1/me/two-factor`                           | 🔑 nhân viên | Nhận `{ currentPassword }`, trả `{ secret, otpauthUrl }`; chưa bật                                                              | INF-57      |
| POST          | `/api/v1/me/two-factor/confirmation`              | 🔑 nhân viên | Nhận `{ code }`, bật, trả `{ recoveryCodes }` đúng một lần                                                                      | INF-57      |
| POST          | `/api/v1/me/two-factor/removal`                   | 🔑          | Nhận `{ currentPassword, code }`, tắt → 204                                                                                     | INF-57      |
| POST          | `/api/v1/me/deletion`                             | 🔑          | `{ currentPassword }` → 204, xoá cookie. 403 với nhân viên; 409 `ACCOUNT_IN_USE`                                               | AUTH-15     |
| POST          | `/api/v1/me/email`                                | 🔑          | `{ email, currentPassword }` → người dùng như `GET /me`. Chỉ khi chưa xác minh (403); 400 `currentPassword` sai; `EMAIL_TAKEN` | AUTH-13     |
| GET           | `/api/v1/me/sessions`                             | 🔑          | `{ data: [{ id, userAgent, ip, lastUsedAt, current }] }`                                                                       | AUTH-13     |
| DELETE        | `/api/v1/me/sessions`, `/api/v1/me/sessions/{id}` | 🔑          | Đăng xuất mọi thiết bị khác, hoặc một thiết bị → 204                                                                           | AUTH-13     |
| GET, POST     | `/api/v1/me/addresses`                            | 🔑          |                                                                                                                                | AUTH-06     |
| PATCH, DELETE | `/api/v1/me/addresses/{id}`                       | 🔑          |                                                                                                                                | AUTH-06     |
| GET           | `/api/v1/me/favorites`                            | 🔑          | Danh sách yêu thích, thẻ sản phẩm, phân trang                                                                                  | FAV-02      |
| GET           | `/api/v1/me/favorites/slugs`                      | 🔑          | Slug mọi sản phẩm yêu thích                                                                                                    | FAV-03      |
| PUT, DELETE   | `/api/v1/me/favorites/{slug}`                     | 🔑          | Thêm, bỏ một sản phẩm → 204                                                                                                    | FAV-01      |

`POST /auth/register` nhận `{ email, password, fullName }`; trường lạ (kể cả `role`) → 400 `VALIDATION_ERROR`. Email được cắt khoảng trắng, so trùng không phân biệt hoa thường. Họ tên không chứa đường dẫn hay ký tự điều khiển (nó đi vào email). Mật khẩu 8–72 ký tự và không nằm trong danh sách 1000 mật khẩu phổ biến (`modules/account/models/common-passwords.ts`). Thành công → 201: Quá 20 lần đăng ký trong một giờ từ một IP → 429.

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9…",
  "user": {
    "id": "0190f0e0-…",
    "email": "an@example.com",
    "fullName": "Nguyễn An",
    "role": "CUSTOMER"
  }
}
```

kèm header `Set-Cookie: stride_rt=…; Path=/api/v1/auth; Expires=…; HttpOnly; Secure; SameSite=Strict`. Refresh token không bao giờ nằm trong body.

`POST /auth/login` nhận `{ email, password }` và trả 200 cùng định dạng, cùng cookie. Sai email hay sai mật khẩu đều trả 401 `INVALID_CREDENTIALS` với cùng `detail`. Khi email không tồn tại, server vẫn kiểm một chuỗi băm giả để thời gian phản hồi không lộ email nào đã đăng ký. Mỗi lần đăng nhập mở một family refresh token mới. Lần thử thứ 6 trong 15 phút với cùng email và IP → 429 `TOO_MANY_REQUESTS` kèm `Retry-After` (giây), kể cả khi mật khẩu đúng (NFR-05). Một IP đăng nhập quá 100 lần trong 15 phút cũng nhận 429, lần đúng cũng tính.

Mọi endpoint dưới `/api/v1` còn chịu giới hạn chung theo IP (`RATE_LIMIT_PER_MINUTE`, mặc định 300 request mỗi phút) → 429 kèm `Retry-After`.

`POST /auth/refresh` và `POST /auth/logout` không có body; trình duyệt tự gửi cookie `stride_rt` (cookie chỉ đi kèm path `/api/v1/auth`). Cả hai phải có header `Origin` trùng `WEB_ORIGIN`, thiếu hoặc khác → 403 `FORBIDDEN` (chống CSRF).

- Refresh thành công → 200 cùng định dạng đăng nhập và cookie mới; token cũ bị thu hồi.
- Thiếu cookie, token không tồn tại hoặc hết hạn → 401 `UNAUTHENTICATED`.
- Phiên kết thúc 30 ngày sau lúc đăng nhập, dù vẫn làm mới đều → 401 `UNAUTHENTICATED`. Request mang hai cookie `stride_rt` cũng vậy.
- Token đã thu hồi bị dùng lại → 401 `TOKEN_REUSED`, mọi token cùng family bị thu hồi. Ngoại lệ: token vừa được thay trong 20 giây và phiên chưa đăng xuất → 200 với token mới, nên hai tab làm mới cùng lúc không bị đăng xuất.
- Mọi 401 của refresh đều xoá cookie.
- Logout → 204 và xoá cookie, kể cả khi không có cookie.

`POST /auth/forgot-password` chỉ ghi yêu cầu; worker gửi email sau vài giây. Từ lần thứ 6 trong 15 phút cho cùng email: vẫn 202, không gửi thêm thư. `POST /auth/reset-password`: link sai, hết hạn hay đã dùng → 400 `VALIDATION_ERROR` ở trường `token`; thành công thì mọi refresh token và link khác của người đó hết tác dụng.

Đăng ký xong worker gửi link xác minh. `user` trong mọi phản hồi có `emailVerified` và `permissions` (quyền ở trang quản trị, rỗng với khách). `POST /auth/verify-email` không cần đăng nhập; link sai, hết hạn hay đã dùng → 400 ở trường `token`; mở lại link đã dùng khi email đã xác minh → 204. Gửi lại quá 5 lần trong 15 phút → 429.

`POST /me/password` nhận `{ currentPassword, newPassword }`. Thành công → 200 cùng định dạng đăng nhập và cookie mới; mọi refresh token cũ bị thu hồi (access token đã phát ở máy khác còn dùng được tới khi hết hạn, tối đa 15 phút). Sai mật khẩu hiện tại → 400 `VALIDATION_ERROR` ở ô `currentPassword`. Lần thử thứ 6 trong 15 phút → 429.

`POST /auth/login` nhận thêm `code` (6 số hoặc mã dự phòng). Tài khoản đã bật xác thực hai lớp: thiếu mã → 401 `TWO_FACTOR_REQUIRED`, sai → 401 `TWO_FACTOR_INVALID`. Lần sai mã tính chung trần đăng nhập với sai mật khẩu. `GET /me/two-factor` trả `{ enabled, required, recoveryCodesLeft }`. Khi `required` là `true`: mọi route 🛡️ trả 403 `TWO_FACTOR_SETUP_REQUIRED` tới khi bật xong, và `POST /me/two-factor/removal` trả 409 `INVALID_TRANSITION` (FR-AUTH-17).

Đăng xuất một thiết bị thu hồi refresh token của nó; access token đã phát còn dùng được tới khi hết hạn, tối đa 15 phút. `id` không phải của mình thì không làm gì. Phiên đang dùng được nhận ra qua claim `sid` trong access token.

Route 🔑 và 🛡️ đọc access token từ header `Authorization: Bearer <token>`, không đọc từ cookie. Thiếu, sai hoặc hết hạn → 401 `UNAUTHENTICATED` kèm `WWW-Authenticate: Bearer`; client gọi `/auth/refresh` rồi thử lại một lần. Route 🛡️ mà người gọi không đủ quyền → 403 `FORBIDDEN`. `GET /me` trả `{ id, email, fullName, role, emailVerified, permissions }`; tài khoản đã bị xoá thì 401 dù token còn hạn.

**Sổ địa chỉ** (FR-AUTH-06). Một địa chỉ có dạng:

```json
{
  "id": "0190f0e0-…",
  "recipientName": "Nguyễn An",
  "phone": "0901234567",
  "province": "Thành phố Hà Nội",
  "district": "",
  "ward": "Phường Ba Đình",
  "street": "12 Kim Mã",
  "isDefault": true
}
```

- `GET /me/addresses` → `{ "data": [...] }`, địa chỉ mặc định đứng đầu, sau đó mới nhất trước.
- `district` là di sản của địa giới trước 1/7/2025: không gửi thì để trống; `PATCH` đổi `ward` mà không gửi `district` thì xoá.
- `POST /me/addresses` nhận mọi trường trừ `id`; `isDefault` tuỳ chọn → 201. Địa chỉ đầu tiên luôn là mặc định. Đã có 10 địa chỉ → 422 `ADDRESS_LIMIT_REACHED`.
- `PATCH /me/addresses/{id}` nhận một phần các trường. `isDefault` chỉ nhận `true`: đặt địa chỉ này làm mặc định và bỏ mặc định của địa chỉ cũ. Muốn đổi mặc định thì đặt địa chỉ khác, không bỏ trực tiếp.
- `DELETE /me/addresses/{id}` → 204. Không có địa chỉ đó (hay là của người khác) thì vẫn 204 và không xoá gì: mọi `DELETE` đều vậy. Xoá địa chỉ mặc định thì địa chỉ mới nhất còn lại thành mặc định.
- Số điện thoại là di động Việt Nam, nhận dạng `+84…` và có khoảng trắng, dấu chấm hay gạch; lưu thành `0xxxxxxxxx`.
- Địa chỉ của người khác hoặc mã không tồn tại → 404.

**Yêu thích** (FR-FAV-01 → 03). Theo sản phẩm, định danh bằng slug như trang chi tiết.

- `PUT /me/favorites/{slug}` → 204, không có body. Đã có thì vẫn 204 và không đổi thứ tự. Sản phẩm không tồn tại, đã ẩn hay không còn phối màu đang bán → 404. Đã có 100 sản phẩm mà sản phẩm này chưa có → 422 `FAVORITES_FULL`; 100 tính cả sản phẩm đang ẩn (BR-22).
- `DELETE /me/favorites/{slug}` → 204, kể cả khi sản phẩm không có trong danh sách hay không tồn tại.
- `GET /me/favorites?page&limit` → cùng dạng với `GET /products` (`data` là thẻ, `meta`), mới thêm trước. Thẻ là phối màu đang bán đầu tiên theo thứ tự của trang chi tiết. Sản phẩm đang ẩn không hiện, không tính vào `total`, và hiện lại khi bán tiếp.
- `GET /me/favorites/slugs` → `{ "data": ["stride-pace-runner-2-men", …] }`, mới thêm trước, tối đa 100: web dùng để đánh dấu nút tim trên trang danh sách và chi tiết.

**Báo khi có hàng** (FR-NTF-05): `POST /me/stock-alerts` 🔒 nhận `{ skuId }`, trả 204. Size còn hàng thì trả 409 `SIZE_IN_STOCK` và không ghi gì (trang tải lại sản phẩm); đã có đăng ký thì đặt lại để báo lần nữa. SKU không tồn tại hay đã ẩn → 404.

### 4.4. Giỏ hàng

| Method | Path                         |     | Mô tả                                                                                      | FR          |
| ------ | ---------------------------- | --- | ------------------------------------------------------------------------------------------ | ----------- |
| GET    | `/api/v1/cart`               | 🔑  | Giỏ, giá hiện tại, cảnh báo từng dòng, tạm tính, phí ship, tổng                            | CART-04     |
| PUT    | `/api/v1/cart/items/{skuId}` | 🔑  | `{ quantity }`: tạo hoặc thay số lượng (idempotent)                                        | CART-02, 03 |
| DELETE | `/api/v1/cart/items/{skuId}` | 🔑  | → 204                                                                                      | CART-05     |
| DELETE | `/api/v1/cart`               | 🔑  | Xoá cả giỏ → 204                                                                           | CART-05     |
| POST   | `/api/v1/cart/merge`         | 🔑  | _(P1)_ Gộp giỏ tạm: `{ items: [{ skuId, quantity }] }`, trả giỏ và `skipped` | CART-06     |
| POST   | `/api/v1/cart/preview`       |     | Giá giỏ tạm: `{ items: [{ skuId, quantity }] }`, không ghi gì                              | CART-07     |

`GET /cart` (chưa có giỏ thì trả giỏ rỗng):

```json
{
  "items": [
    {
      "skuId": "0190f0e0-…",
      "size": "42",
      "quantity": 2,
      "productName": "Pegasus 41",
      "productSlug": "pegasus-41",
      "colorwayName": "Đen",
      "styleCode": "PG-001",
      "image": { "url": "https://…", "alt": "Pegasus đen" },
      "unitPrice": 2632000,
      "originalPrice": 3290000,
      "lineTotal": 5264000,
      "stockStatus": "IN_STOCK",
      "issue": null,
      "maxQuantity": 5
    }
  ],
  "itemCount": 2,
  "subtotal": 5264000,
  "shippingFee": 0,
  "total": 5264000,
  "canCheckout": true
}
```

- `unitPrice` là giá bán **hiện tại** (BR-02). `originalPrice` là giá gốc khi đang sale, không sale thì `null`.
- `issue` là `UNAVAILABLE` (sản phẩm hoặc phối màu ngừng bán), `OUT_OF_STOCK`, `INSUFFICIENT_STOCK` hoặc `null`.
- `maxQuantity` là số lượng tối đa đặt được lúc này (≤ 5); không có số tồn chính xác (FR-CAT-08).
- `subtotal` bỏ các dòng `UNAVAILABLE` và `OUT_OF_STOCK`. `shippingFee` là phí giao tiêu chuẩn (BR-07), vì giỏ chưa chọn cách giao; giỏ rỗng thì 0. `canCheckout` chỉ `true` khi giỏ không rỗng và không dòng nào có `issue`.

`PUT /cart/items/{skuId}` nhận `{ quantity }` (số nguyên) và trả lại cả giỏ như `GET /cart`. Gửi lại cùng số lượng cho cùng kết quả. Thêm vào giỏ **không giữ hàng** (BR-04): tồn kho chỉ được kiểm tra.

- `quantity` ngoài 1–5 → 422 `INVALID_QUANTITY`.
- Giỏ đã có 20 dòng mà SKU chưa có trong giỏ → 422 `CART_FULL`. Đổi số lượng của dòng đã có vẫn được.
- `quantity` lớn hơn tồn kho → 409 `INSUFFICIENT_STOCK`, `errors: [{ skuId, maxQuantity }]` (`maxQuantity` = 0 khi hết hàng).
- Sản phẩm hoặc phối màu ngừng bán → 422 `ITEM_UNAVAILABLE`. SKU không tồn tại → 404.

`DELETE /cart/items/{skuId}` và `DELETE /cart` trả 204, kể cả khi dòng hoặc giỏ đã rỗng.

`POST /cart/merge` gộp giỏ tạm của trình duyệt vào giỏ của khách lúc đăng nhập (FR-CART-06). Body là `{ items: [{ skuId, quantity }] }`, tối đa 20 dòng, mỗi SKU một dòng (`mergeId` của bản web cũ còn được nhận và bỏ qua). Trả 200 với cả giỏ như `GET /cart`, cộng thêm `skipped`:

```json
{ "items": [], "itemCount": 6, "skipped": ["4e7a…"] }
```

- Cùng SKU thì lấy số lớn hơn giữa giỏ server và giỏ tạm, nên gửi lại cùng body không đổi gì. Số lượng quá 5 bị cắt về 5; dưới 1 bị bỏ qua.
- Dòng hết hàng, không đủ hàng, ngừng bán hay chỉ bán theo đợt mở bán vẫn vào giỏ, kèm `issue` như `GET /cart` (BR-04).
- `skipped` là các `skuId` không vào được: giỏ đã đủ 20 dòng (dòng mới vào theo thứ tự gửi lên), hoặc SKU không còn tồn tại.
- SKU trùng hoặc quá 20 dòng → 400 `VALIDATION_ERROR`. Web xoá giỏ tạm sau khi gộp xong, hoặc khi server từ chối hẳn (400, 422).

`POST /cart/preview` (công khai) tính giỏ tạm của khách chưa đăng nhập (FR-CART-07). Body `{ items: [{ skuId, quantity }] }`, tối đa 20 dòng, mỗi SKU một dòng. 200 cùng dạng `GET /cart`, dòng theo thứ tự gửi lên, thêm `missing`: các `skuId` không còn tồn tại (web bỏ khỏi giỏ tạm). Sản phẩm ngừng bán vẫn trả về với `issue: "UNAVAILABLE"`. `quantity` ngoài 1–5 → 422 `INVALID_QUANTITY`.

`GET /products/pairings?for={slug},{slug}&limit=2` (công khai, FR-CART-08) → `{ "data": [thẻ sản phẩm như `GET /products`] }`: sản phẩm còn hàng, khác danh mục với các sản phẩm `for`, cùng ít nhất một môn, cùng giới tính với một sản phẩm `for` hoặc `UNISEX` (mọi sản phẩm `for` đều `UNISEX` thì giới nào cũng được); chung nhiều môn trước, rồi mới ra mắt trước. `for` tối đa 30 slug, `limit` 1–8 (mặc định 2); không gửi `for` thì `data` rỗng.

### 4.5. Đơn hàng

| Method | Path                                 |     | Mô tả                                                                                                                                                           | FR                  |
| ------ | ------------------------------------ | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| POST   | `/api/v1/checkout/quote`             | 🔑  | Báo giá giỏ hiện tại: `{ shippingMethod?, promoCode? }`                                                                                                         | ORD-12, 13          |
| POST   | `/api/v1/orders`                     | 🔑  | Header `Idempotency-Key`. Body `{ addressId, note?, expectedTotal, expectedLines?, paymentMethod?, shippingMethod?, promoCode? }` → 201 (mới) hoặc 200 (replay) | ORD-01 → 07, PAY-01 |
| GET    | `/api/v1/orders`                     | 🔑  | Đơn của tôi                                                                                                                                                     | ORD-08              |
| GET    | `/api/v1/orders/{code}`              | 🔑  | Chi tiết và lịch sử trạng thái                                                                                                                                  | ORD-08, 09          |
| POST   | `/api/v1/orders/{code}/cancellation` | 🔑  | `{ reason? }`                                                                                                                                                   | ORD-10              |
| POST   | `/api/v1/orders/{code}/payments`     | 🔑  | Thanh toán lại đơn online, không có body → 201                                                                                                                  | PAY-05              |

`POST /checkout/quote` tính tổng của đơn nếu đặt bây giờ, không ghi gì và không giữ hàng (FR-ORD-12). Body `{ shippingMethod?, promoCode? }` (`STANDARD` mặc định, hoặc `EXPRESS`; mã 3–20 chữ và số, không phân biệt hoa thường, chuỗi trống coi như không gửi); body trống cũng được. 200: Một khách tra mã quá 30 lần trong 15 phút (báo giá và đặt hàng có `promoCode`) → 429.

```json
{
  "shippingMethod": "EXPRESS",
  "promoCode": "SALE10",
  "subtotal": 5264000,
  "discount": 526400,
  "shippingFee": 40000,
  "total": 4777600,
  "shippingOptions": [
    { "method": "STANDARD", "fee": 0, "minDays": 2, "maxDays": 4 },
    { "method": "EXPRESS", "fee": 40000, "minDays": 1, "maxDays": 2 }
  ]
}
```

Lỗi: `CART_EMPTY`, `ITEM_UNAVAILABLE` như khi đặt hàng; mã không dùng được → 422 `PROMO_CODE_INVALID`, `errors: [{ path: "promoCode", reason }]` với `reason` là `NOT_FOUND` (không có hoặc đã tắt), `EXPIRED`, `USED_UP` hoặc `USER_LIMIT` (khách đã dùng hết lượt của mình). Thiếu hàng chỉ báo lúc đặt (`OUT_OF_STOCK`).

`POST /orders` đặt **toàn bộ** giỏ thành một đơn, mặc định COD:

```http
POST /api/v1/orders
Authorization: Bearer …
Idempotency-Key: 7f9c1e2a-5b8d-4c3e-9a1f-2d6b8e0c4a71

{ "addressId": "0190f0e0-…", "note": "Giao giờ hành chính", "expectedTotal": 5264000 }
```

201:

```json
{
  "code": "STR-261222-7KQ2MX",
  "status": "PENDING",
  "paymentMethod": "COD",
  "paymentStatus": "UNPAID",
  "paymentDueAt": null,
  "shippingMethod": "STANDARD",
  "subtotal": 5264000,
  "promoCode": null,
  "discount": 0,
  "shippingFee": 0,
  "total": 5264000,
  "shippingAddress": {
    "recipientName": "Lê Hùng",
    "phone": "0901234567",
    "province": "Thành phố Hồ Chí Minh",
    "district": "",
    "ward": "Phường Sài Gòn",
    "street": "12 Lê Lợi"
  },
  "note": "Giao giờ hành chính",
  "items": [
    {
      "skuId": "0190f0e0-…",
      "productSlug": "pegasus-41",
      "productName": "Pegasus 41",
      "colorwayName": "Đen",
      "styleCode": "PG-001",
      "size": "42",
      "imageUrl": "https://…",
      "unitPrice": 2632000,
      "quantity": 2,
      "lineTotal": 5264000
    }
  ],
  "history": [
    {
      "fromStatus": null,
      "toStatus": "PENDING",
      "reason": null,
      "createdAt": "2026-12-22T08:00:00.000Z"
    }
  ],
  "cancelledAt": null,
  "cancelReason": null,
  "createdAt": "2026-12-22T08:00:00.000Z",
  "paymentUrl": null
}
```

- `paymentDueAt`: hạn trả của đơn `ONLINE` còn `PENDING` và chưa trả, bằng lúc đặt cộng `PAYMENT_TTL` (BR-14), để web đếm ngược; đơn khác `null`. Có cả trong `GET /orders` và `GET /orders/{code}`.
- `lastPaymentFailed` (chỉ ở chi tiết đơn): lần trả online mới nhất bị VNPay báo không thành, để trang quay về từ VNPay hiện ngay nút "Thanh toán lại" thay vì chờ tiếp.
- `paymentUnderReview`: VNPay nghi một lần trả của đơn (mã `07`). Đơn không bị huỷ tự động, không thanh toán lại được, và `paymentDueAt` là `null`.
- `paymentMethod`: `COD` (mặc định) hoặc `ONLINE`; giá trị khác → 400 `VALIDATION_ERROR`. Đơn `ONLINE` có thêm một giao dịch `PENDING` với số tiền bằng `total`, ghi cùng transaction (FR-PAY-01), và `paymentUrl` là trang thanh toán VNPay. Đơn COD có `paymentUrl: null`.
- `paymentUrl` là trang thanh toán VNPay 2.1.0 (`VNPAY_PAYMENT_URL`) với các tham số `vnp_*` ([ADR-0013](adr/0013-vnpay-sandbox.md)): `vnp_Amount` = `total` × 100, `vnp_TxnRef` là id giao dịch bỏ dấu gạch, `vnp_CreateDate` là lúc tạo giao dịch và `vnp_ExpireDate` là lúc đặt cộng `PAYMENT_TTL` (BR-14), cả hai dạng `yyyyMMddHHmmss` giờ Việt Nam; `vnp_IpAddr` là IP của khách; `vnp_ReturnUrl` là trang chi tiết đơn trên web. `vnp_SecureHash` là HMAC-SHA512 hex, khoá `VNPAY_HASH_SECRET`, trên chuỗi query đứng trước nó (tham số xếp theo tên, mã hoá URL, khoảng trắng thành `+`). Gửi lại cùng key trả lại URL của cùng giao dịch đang chờ (cùng `vnp_TxnRef`).
- `Idempotency-Key`: 8–100 ký tự chữ, số, `_`, `-` (thường là UUID). Thiếu hoặc sai dạng → 400 `VALIDATION_ERROR` với `path: "idempotency-key"`.
- Gửi lại cùng key với cùng body → **200** với đúng đơn đã tạo, không trừ kho thêm (FR-ORD-04). Cùng key, body khác → 409 `IDEMPOTENCY_KEY_REUSED`. Key tính riêng cho từng khách; key gắn với đơn nên không hết hạn sau 24 giờ.
- Yêu cầu bị lỗi nghiệp vụ không giữ key: sửa lại rồi gửi cùng key thì server chạy lại từ đầu. Client sinh một key cho mỗi lần bấm "Đặt hàng" và dùng lại key đó khi thử lại vì lỗi mạng.
- `expectedTotal` là tổng khách đã thấy ở giỏ. Server tự tính giá (BR-06); khác → 409 `PRICE_CHANGED`, `errors: [{ expectedTotal, total }]`, không trừ kho.
- `expectedLines` (tuỳ chọn): `[{ skuId, quantity, unitPrice }]`, các dòng khách đang thấy. Giỏ đã đổi (đổi ở tab khác) thì không đặt, dù tổng tình cờ vẫn bằng.
- Giỏ rỗng → 422 `CART_EMPTY`. Có dòng ngừng bán → 422 `ITEM_UNAVAILABLE`, `errors: [{ skuId }]`. Địa chỉ không phải của khách → 404.
- Thiếu hàng ở bất kỳ dòng nào → 409 `OUT_OF_STOCK`, `errors: [{ skuId, requested, available }]` liệt kê **mọi** dòng thiếu; không dòng nào bị trừ kho (BR-05).
- Thành công thì tồn kho giảm, các dòng đã đặt rời khỏi giỏ và đơn có dòng lịch sử `→ PENDING`, tất cả trong một transaction.
- `items` và `shippingAddress` là **bản chụp** lúc đặt (BR-11). Riêng `items[].productSlug` là slug hiện tại của sản phẩm, để web mở trang viết đánh giá; có ở mọi phản hồi trả đơn.

`GET /orders?page=1&limit=24` trả đơn của khách, mới nhất trước, theo định dạng phân trang chung:

```json
{
  "data": [
    {
      "code": "STR-261222-7KQ2MX",
      "status": "PENDING",
      "paymentMethod": "COD",
      "paymentStatus": "UNPAID",
      "paymentDueAt": null,
      "total": 5264000,
      "itemCount": 2,
      "firstItem": { "productName": "Pegasus 41", "imageUrl": "https://…" },
      "createdAt": "2026-12-22T08:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 24, "total": 1, "totalPages": 1 }
}
```

`GET /orders/{code}` trả chi tiết giống phản hồi đặt hàng, `history` xếp theo thời gian. Mã đơn không phân biệt hoa thường; sai định dạng → 400. Đơn của khách khác → 404, không phải 403 (FR-ORD-09). Đơn đọc từ bản chụp nên sản phẩm đã ẩn vẫn xem được (BR-13).

`POST /orders/{code}/cancellation` nhận `{ reason? }` (không bắt buộc, tối đa 500 ký tự; có thể không gửi body) và trả 200 với chi tiết đơn đã huỷ:

- Chỉ huỷ được đơn `PENDING` của chính mình (BR-08). Trạng thái khác → 409 `INVALID_TRANSITION`, `errors: [{ from, to: "CANCELLED" }]`. Đơn của khách khác → 404.
- Trong cùng một transaction: đơn sang `CANCELLED`, `cancelledAt` và `cancelReason` được ghi, `version` tăng, mọi dòng được cộng trả kho (BR-09), thêm dòng lịch sử `PENDING → CANCELLED` kèm lý do.
- Hai yêu cầu huỷ cùng lúc: chỉ một yêu cầu đổi được trạng thái (điều kiện `status` và `version` trong câu UPDATE), yêu cầu kia nhận 409; kho chỉ được trả một lần.

`POST /orders/{code}/payments` mở một giao dịch mới khi lần trả trước lỗi hoặc bị bỏ dở (FR-PAY-05), trả 201 với chi tiết đơn và `paymentUrl` như `POST /orders`:

- Chỉ đơn `ONLINE` của chính mình, còn `PENDING`, chưa trả và chưa quá `PAYMENT_TTL` kể từ lúc đặt (BR-14). Khác → 409 `PAYMENT_NOT_ALLOWED`. Đơn của khách khác → 404. Quá 5 lần trong 15 phút của một tài khoản → 429.
- Trong cùng một transaction: giao dịch `PENDING` cũ (nếu có) thành `EXPIRED`, thêm giao dịch `PENDING` mới bằng `total`, nên `vnp_TxnRef` mới. Hạn của URL vẫn tính từ lúc đặt đơn, không gia hạn.
- Khách lỡ trả cả giao dịch cũ thì IPN của nó vẫn được ghi nhận (`EXPIRED → SUCCEEDED`, SRS mục 3.2).
- Nhiều yêu cầu cùng lúc chạy lần lượt (khoá đơn), luôn còn đúng một giao dịch `PENDING`.

**Đổi trả** (FR-RET-01, BR-28), chỉ đơn của chính mình (đơn khác → 404):

- `GET /orders/{code}/returns` → `{ returnableUntil, returnable: [{ skuId, quantity }], requests }`; `returnableUntil` là `null` khi không còn gửi được. Mỗi yêu cầu: `{ id, status, reason, note, refundAmount, createdAt, items: [{ skuId, quantity }] }`.
- `POST /orders/{code}/returns` nhận `{ reason, items: [{ skuId, quantity }], bankAccount? }`, trả 201 cùng dạng trên. Đơn COD bắt buộc có `bankAccount: { bank, number, holder }` (`number` 6–20 chữ số); đơn online thì bỏ qua. Không đủ điều kiện → 409 `RETURN_NOT_ALLOWED`; quá số còn trả → 400 ở `items`.

**Mở bán giới hạn** (FR-DROP-02, 03):

| Method | Path                        |     | Mô tả                                                                                                                                                   | Story   |
| ------ | --------------------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| GET    | `/api/v1/drops`             | 🔓  | Đợt sắp mở và đang mở: `{ now, shippingOptions, data: [{ id, opensAt, endsAt, product, colorway, sizes: [{ skuId, size, available }] }] }`; danh sách đợt trễ tối đa 1 giây, `now` thì không | DROP-05 |
| POST   | `/api/v1/drops/{id}/orders` | 🔑  | `{ skuId, addressId, shippingMethod?, expectedTotal }`, header `Idempotency-Key`; trả đơn và `paymentUrl` (201, gửi lại 200)                            | DROP-02 |

Lỗi của `POST /drops/{id}/orders`: 404 đợt, size hay địa chỉ không có (hoặc của người khác); 409 `DROP_NOT_OPEN`, `DROP_LIMIT`, `OUT_OF_STOCK`, `PRICE_CHANGED`, `IDEMPOTENCY_KEY_REUSED`; 422 `ITEM_UNAVAILABLE`; 429 khi gọi quá dày; 503 kèm `Retry-After` khi đã có 1.000 người đang xếp hàng mua.

### 4.6. Thanh toán

| Method | Path                         |     | Mô tả                                                                         |
| ------ | ---------------------------- | --- | ----------------------------------------------------------------------------- |
| GET    | `/api/v1/payments/vnpay/ipn` | 🔓  | VNPay báo kết quả một giao dịch (IPN); xác thực bằng chữ ký, không bằng phiên |

VNPay gọi từ máy chủ của họ với các tham số `vnp_*` trên query ([ADR-0013](adr/0013-vnpay-sandbox.md)). Phản hồi **luôn là HTTP 200** với body `{ "RspCode", "Message" }` VNPay đọc được, không theo dạng lỗi ở mục 3:

| `RspCode` | Khi nào                                                                                                                                     | Thay đổi                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `97`      | `vnp_SecureHash` thiếu hoặc sai: HMAC-SHA512 khoá `VNPAY_HASH_SECRET` trên các tham số `vnp_*` khác, xếp và mã hoá như `paymentUrl` (BR-15) | Không                                                         |
| `99`      | Thiếu `vnp_ResponseCode` hoặc `vnp_TransactionStatus`: không phải IPN (link thanh toán cũng ký cùng khoá); log `warn`                       | Không                                                         |
| `01`      | `vnp_TxnRef` không phải id của giao dịch nào                                                                                                | Không                                                         |
| `04`      | `vnp_Amount` khác số tiền của giao dịch × 100 (BR-16); log `warn`                                                                           | Không                                                         |
| `02`      | Giao dịch đã xử lý, hoặc kết quả đòi một chuyển ✗ ở SRS mục 3.2 (IPN trùng, tới trễ, sai thứ tự; FR-PAY-03)                                 | Không                                                         |
| `00`      | Đã ghi nhận                                                                                                                                 | Giao dịch `SUCCEEDED` (lưu `vnp_TransactionNo`) hoặc `FAILED` |

- `vnp_ResponseCode = 07` hoặc `vnp_TransactionStatus` là `04`, `07` (đã trừ tiền nhưng chưa thành công) trả `00` nhưng giao dịch giữ nguyên trạng thái, chỉ đánh dấu `suspectAt`: đơn không thanh toán lại được, không tự huỷ, và trang quản trị báo nhân viên kiểm ở cổng.
- Thành công khi `vnp_ResponseCode` và `vnp_TransactionStatus` đều là `00`; mọi kết quả khác (khách huỷ là `24`) là thất bại, đơn vẫn `UNPAID` để khách thanh toán lại.
- Thành công thì đơn sang `paymentStatus = PAID` trong cùng transaction (FR-PAY-04), kể cả khi đơn đã huỷ: giao dịch `EXPIRED` vẫn nhận tiền về trễ, đơn giữ `CANCELLED` và cần hoàn tiền (BR-17). Đơn vừa chuyển sang `PAID` thì ghi sự kiện `PAYMENT_SUCCEEDED` vào outbox, để worker gửi email "thanh toán thành công" (FR-NTF-02); đơn huỷ rồi thì email báo sẽ hoàn tiền.
- Dòng giao dịch bị khoá trong lúc xử lý, nên cùng một IPN tới nhiều lần cùng lúc chỉ được ghi một lần; các lần sau nhận `02`.
- Lỗi không lường trước (database không trả lời) thì trả 500 như mọi endpoint khác, để VNPay gửi lại sau.

### 4.7. Quản trị

| Method        | Path                                                      |     | Mô tả                                                                                                                                                                                                                   | FR         |
| ------------- | --------------------------------------------------------- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| GET, POST     | `/api/v1/admin/products`                                  | 🛡️  | Danh sách (kể cả đã ẩn), tạo                                                                                                                                                                                            | ADM-01, 02 |
| GET, PATCH    | `/api/v1/admin/products/{id}`                             | 🛡️  | Xem, sửa, ẩn hoặc hiện (`isActive`)                                                                                                                                                                                     | ADM-01     |
| POST          | `/api/v1/admin/products/{id}/colorways`                   | 🛡️  | Thêm phối màu                                                                                                                                                                                                           | ADM-01     |
| PATCH         | `/api/v1/admin/colorways/{id}`                            | 🛡️  | Sửa giá, tên, màu, ảnh                                                                                                                                                                                                  | ADM-01, 02 |
| POST          | `/api/v1/admin/colorways/{id}/skus`                       | 🛡️  | Thêm size                                                                                                                                                                                                               | ADM-01     |
| PATCH         | `/api/v1/admin/skus/{id}`                                 | 🛡️  | `{ isActive }`                                                                                                                                                                                                          | ADM-13     |
| PUT           | `/api/v1/admin/skus/{id}/stock`                           | 🛡️  | `{ stock, version }`                                                                                                                                                                                                    | ADM-03     |
| GET           | `/api/v1/admin/skus`                                      | 🛡️  | `?q, stock, page, limit`                                                                                                                                                                                                | ADM-10     |
| GET           | `/api/v1/admin/dashboard`                                 | 🛡️  | `?days=7\|14\|30`                                                                                                                                                                                                       | ADM-08     |
| GET           | `/api/v1/admin/orders`                                    | 🛡️  | `?status, from, to, q, needsRefund, sort`                                                                                                                                                                               | ADM-05, 09 |
| POST          | `/api/v1/admin/orders/{code}/payments/{paymentId}/refund` | 🛡️  |                                                                                                                                                                                                                         | PAY-09     |
| GET           | `/api/v1/admin/orders/{code}`                             | 🛡️  |                                                                                                                                                                                                                         | ADM-05     |
| POST          | `/api/v1/admin/orders/{code}/transitions`                 | 🛡️  | `{ to, reason?, trackingCode?, carrier?, restock?, version }`; `trackingCode` bắt buộc khi `to` là `SHIPPING`; `carrier` là `GHN`, `GHTK`, `VIETTEL_POST` hay `JT`; `restock: false` chỉ có nghĩa khi huỷ đơn đang giao | ADM-06, 07 |
| PATCH         | `/api/v1/admin/orders/{code}/tracking`                    | 🛡️  | `{ trackingCode, carrier?, version }`; không gửi `carrier` thì giữ hãng cũ                                                                                                                                              | ADM-18     |
| GET, POST     | `/api/v1/admin/promo-codes`                               | 🛡️  | `?page, limit` · `{ code, percent, maxUses, expiresAt, isActive? }`                                                                                                                                                     | ADM-11     |
| PATCH         | `/api/v1/admin/promo-codes/{id}`                          | 🛡️  | `{ percent?, maxUses?, expiresAt?, isActive? }`                                                                                                                                                                         | ADM-11     |
| GET           | `/api/v1/admin/reviews`                                   | 🛡️  | Query: `product` (slug), `q` (một phần tên sản phẩm, không phân biệt dấu), `status` (`VISIBLE`, `HIDDEN`), `page`, `limit`                                                                                              | REV-05     |
| PATCH         | `/api/v1/admin/reviews/{id}`                              | 🛡️  | `{ isHidden }`                                                                                                                                                                                                          | REV-05     |
| GET           | `/api/v1/admin/audit-logs`                                | 🛡️  | Query: `target` (`product`, `colorway`, `sku`, `promo`, `order`, `return`, `review`, `report`…), `actor` (một phần tên hoặc email), `q` (một phần tên hoặc mã của thứ bị đổi), `page`, `limit`                                                                                | ADM-12     |
| GET           | `/api/v1/admin/users`                                     | 🛡️  | Query: `q` (một phần tên hoặc email), `role`, `page`, `limit`                                                                                                                                                           | ADM-15     |
| PATCH         | `/api/v1/admin/users/{id}`                                | 🛡️  | `{ role?, isLocked? }`, ít nhất một trường                                                                                                                                                                              | ADM-15     |
| GET, POST     | `/api/v1/admin/categories`                                | 🛡️  | `{ name, parentId?, position? }`                                                                                                                                                                                        | ADM-13     |
| PATCH         | `/api/v1/admin/categories/{id}`                           | 🛡️  | `{ name?, parentId?, position?, isActive? }`; đổi sang tên mục khác đã dùng → 409 `SLUG_TAKEN` (cả môn)                                                                                                                 | ADM-13     |
| GET, POST     | `/api/v1/admin/sports`                                    | 🛡️  | `{ name, position? }`                                                                                                                                                                                                   | ADM-13     |
| PATCH         | `/api/v1/admin/sports/{id}`                               | 🛡️  | `{ name?, position?, isActive? }`                                                                                                                                                                                       | ADM-13     |
| GET           | `/api/v1/admin/exports/orders.csv`, `/revenue.csv`        | 🛡️  | Query: `from`, `to` (ngày giờ Việt Nam, tối đa một năm)                                                                                                                                                                 | ADM-17     |
| GET, POST     | `/api/v1/admin/uploads`                                   | 🛡️  | `{ contentType, size }`                                                                                                                                                                                                 | ADM-14     |
| GET           | `/api/v1/admin/returns`                                   | 🛡️  | Query: `status`, `page`, `limit`; cũ nhất trước                                                                                                                                                                         | RET-01     |
| POST          | `/api/v1/admin/returns/{id}/transitions`                  | 🛡️  | `{ to, note?, restock? }`; `note` bắt buộc khi `REJECTED`; `restock: false` khi nhận hàng hỏng                                                                                                                          | RET-01     |
| GET, POST     | `/api/v1/admin/drops`                                     | 🛡️  | `{ colorwayId, opensAt, endsAt }` (ISO 8601)                                                                                                                                                                            | DROP-01    |
| PATCH, DELETE | `/api/v1/admin/drops/{id}`                                | 🛡️  | `{ opensAt?, endsAt? }`                                                                                                                                                                                                 | DROP-01    |

Mọi path bắt đầu bằng `/admin` đi qua `authenticate` rồi `requireStaff` (đọc vai trò từ database) trước khi tới route con; mỗi route kiểm thêm quyền của nó (`requirePermission`). Vì vậy path không tồn tại cũng trả 401 hoặc 403 chứ không 404, người ngoài không dò được route nào có thật.

**Sản phẩm.**

- `GET /admin/products?q&page&limit`:
  - có cả sản phẩm ẩn, mới tạo trước;
  - `q` khớp một phần tên hoặc slug, không phân biệt hoa thường;
  - mỗi dòng `{ id, name, slug, gender, isActive, updatedAt, category: { slug, name }, colorwayCount }`.
- `POST /admin/products` nhận `{ name, slug, description?, gender, category, sports?, isActive? }`:
  - `category` và `sports` là slug, như ở API công khai;
  - `isActive` mặc định `false`, gửi `true` → 400: chưa có phối màu thì khách chỉ gặp 404, hiện nó bằng `PATCH` sau khi thêm phối màu có ảnh và size đang bán;
  - trả 201 với chi tiết.
- `PATCH /admin/products/{id}` nhận `version` đang thấy cùng một phần các trường đó:
  - gửi `sports` là thay cả danh sách;
  - body rỗng → 400.
- Chi tiết (`GET /admin/products/{id}` và phản hồi của POST, PATCH): `{ id, version, name, slug, description, gender, isActive, createdAt, updatedAt, category, sports: [{ slug, name }], colorways: [{ id, version, styleCode, name, colors, price, salePrice, isActive, position, images: [{ url, alt }], skus: [{ id, size, stock, version }] }] }`.
- Lỗi:
  - `version` đã cũ (người khác vừa lưu) → 409 `VERSION_CONFLICT`, không đổi gì; áp dụng cho sản phẩm, phối màu và mã giảm giá;
  - slug đã có → 409 `SLUG_TAKEN`, `errors: [{ path: "slug" }]`;
  - danh mục hoặc môn không tồn tại → 400 `VALIDATION_ERROR` chỉ đúng ô `category` hoặc `sports`.
- Không có endpoint xoá: ẩn bằng `isActive: false` (FR-ADM-01, BR-13).

**Phối màu và size.** Cả ba endpoint trả chi tiết sản phẩm như trên, để trang quản trị vẽ lại từ một nguồn.

- `POST /admin/products/{id}/colorways` nhận `{ styleCode, name, colors, price, salePrice?, releasedAt?, isActive?, images? }`:
  - `styleCode` đổi sang chữ hoa;
  - `colors` có 1–3 nhóm màu;
  - `releasedAt` mặc định là lúc tạo;
  - phối màu mới đứng cuối;
  - trả 201.
- `PATCH /admin/colorways/{id}` nhận `version` của phối màu cùng một phần các trường đó:
  - chỉ gửi một trong hai giá thì BR-02 được kiểm với giá còn lại đang lưu;
  - đổi giá không đổi đơn cũ (BR-11).
- `images` là `[{ url, alt }]` (tối đa 10, `alt` bắt buộc); `url` là `http(s)://…` hoặc file shop tự phục vụ `/catalog/<tên>.<đuôi>`:
  - thứ tự ảnh là thứ tự trong mảng;
  - gửi lên là thay cả danh sách;
  - bản 1 nhập URL, chưa có upload.
- `POST /admin/colorways/{id}/skus` nhận `{ size }`; size mới có tồn 0, nhập số ở màn tồn kho:
  - `size` là số giày (`42`, `42.5`), `XS` → `XXL` hoặc `ONE_SIZE`;
  - size xếp theo `sizeOrder` chung với seed.
- `PATCH /admin/skus/{id}` nhận `{ isActive }`, ẩn hoặc hiện một size (BR-13). Trả chi tiết sản phẩm; mỗi size trong đó có thêm `isActive`.

**Tồn kho.**

- `PUT /admin/skus/{id}/stock` nhận `{ stock, version }`:
  - `stock` là số nguyên 0–100.000;
  - `version` là giá trị nhân viên đang thấy;
  - đúng `version` thì trả 200 `{ id, size, stock, version, isActive }`, `version` tăng 1.
- `version` đã cũ → 409 `VERSION_CONFLICT`, `errors: [{ stock, version }]` là số hiện tại ([ADR-0005](adr/0005-chong-ban-qua-ton-kho.md)):
  - cũ vì nhân viên khác vừa sửa;
  - hoặc vì một đơn vừa trừ kho, do trừ kho cũng tăng `version`.
- `GET /admin/skus?q&stock&page&limit` (FR-ADM-10):
  - `stock`: `all` (mặc định, gồm cả hàng đang ẩn), `low` (tồn ≤ 3) hoặc `out` (tồn 0); `low` và `out` chỉ tính hàng đang bán, khớp số ở trang tổng quan;
  - `q` khớp một phần tên sản phẩm, tên phối màu hoặc mã style, không phân biệt dấu;
  - ít nhất trước; `awaiting` là số trong đơn `PENDING` hay `CONFIRMED` (đã trừ khỏi `stock` nhưng còn trên kệ); mỗi dòng `{ id, size, stock, awaiting, version, isActive, colorway: { id, styleCode, name, image: { url, alt } | null, product: { id, name } } }`.

**Tổng quan.** `GET /admin/dashboard?days=7|14|30` (mặc định 7, FR-ADM-08) trả:

- `days`, `from`, `to`: kỳ đang xem, `to` là hôm nay theo giờ Việt Nam;
- `revenue` và `deliveredOrders`: `{ total, previous, changePercent }`; `previous` là kỳ liền trước cùng độ dài, `changePercent` làm tròn số nguyên, `null` khi `previous` bằng 0 hay âm (BR-25);
- `series`: mỗi ngày của kỳ, cũ trước, `{ date, revenue, orders, previousRevenue, previousOrders }`;
- `queue`: `{ pendingOrders, needsRefund, underReview, openReturns, outOfStock, lowStock, newReviews }`; `underReview` là đơn có giao dịch bị nghi (FR-PAY-09); `openReturns` là yêu cầu trả hàng chờ duyệt hay chờ hoàn tiền; `lowStock` là tồn ≤ 3, gồm cả size đã hết; `newReviews` là đánh giá viết hôm nay;
- `bestSellers`: tối đa 4 sản phẩm bán nhiều nhất trong kỳ, `{ productId, name, slug, category, image: { url, alt } | null, quantity }`.

**Mã giảm giá** (FR-ADM-11). Mỗi mã là `{ id, code, percent, maxUses, usedCount, expiresAt, isActive, createdAt }`.

- `GET /admin/promo-codes?page&limit`: mọi mã, mới tạo trước.
- `POST /admin/promo-codes` → 201. `code` 3–20 chữ và số (được viết hoa), `percent` 1–90, `maxUses` ≥ 1, `perUserLimit` 1–1.000 hoặc `null` (không giới hạn, mặc định), `expiresAt` ISO 8601 kèm múi giờ, `isActive` mặc định `true`. Mã đã có → 409 `PROMO_CODE_TAKEN`. `expiresAt` phải ở tương lai lúc tạo (`PATCH` thì không ràng buộc, để kết thúc sớm một mã).
- `PATCH /admin/promo-codes/{id}` nhận `version` đang thấy (mỗi dòng danh sách có sẵn) và sửa một phần; gửi `code` → 400. `maxUses` thấp hơn `usedCount` → 400 ở trường `maxUses`. Đơn đã đặt giữ số tiền giảm cũ.

**Đơn hàng.**

- `GET /admin/orders?status&from&to&q&needsRefund&underReview&sort&page&limit`:
  - có đơn của mọi khách; `sort`: `newest` (mặc định), `oldest`, `total_desc`, `total_asc`;
  - `from`, `to` là ngày `YYYY-MM-DD` theo giờ Việt Nam, có cả ngày `to`; `to` trước `from` → 400;
  - `q` khớp một phần mã đơn, email hoặc tên khách, không phân biệt hoa thường; tên không phân biệt dấu;
  - `needsRefund=true`: chỉ đơn cần hoàn tay ở cổng: `CANCELLED` còn giữ tiền, hoặc bị thu hai lần (BR-17, BR-27); đè lên `status`; giá trị khác `true` → 400;
  - `underReview=true`: chỉ đơn có giao dịch bị nghi chưa có kết quả, kể cả đơn đã huỷ (FR-PAY-09);
  - mỗi dòng `{ code, status, paymentMethod, paymentStatus, total, itemCount, customer: { email, fullName }, createdAt, needsRefund, suspectedCharge }`.
- `GET /admin/orders/{code}` trả chi tiết như `GET /orders/{code}`, thêm:
  - `version` (gửi lại khi chuyển trạng thái);
  - `customer`;
  - `returnRefunded`: tổng tiền đã hoàn qua yêu cầu đổi trả;
  - mỗi dòng `history` thêm `actor`: tên người thao tác, `null` nếu hệ thống tự đổi;
  - `suspectedCharge`: VNPay đã trừ tiền nhưng nghi ngờ, chưa có kết quả (FR-PAY-04); `suspectPayments` là các khoản đó, `[{ id, amount, createdAt }]`;
  - `needsRefund` và `payments`: các khoản đã thu, mỗi khoản `{ id, amount, gatewayTransactionNo, createdAt, refundedAt, needsRefund }`;
  - `allowedTransitions`: các trạng thái nhân viên chuyển tới được theo SRS mục 3.1, để web hiện nút mà không phải chép bảng. Đơn `ONLINE` chưa trả không có `CONFIRMED` (BR-18).
- `POST /admin/orders/{code}/payments/{paymentId}/refund` ghi nhận nhân viên đã hoàn khoản đó ở cổng (không gọi VNPay), trả chi tiết đơn. Khoản không thuộc đơn → 404; không chờ hoàn → 409 `REFUND_NOT_ALLOWED` (BR-27).
- `POST /admin/orders/{code}/payments/{paymentId}/review` (quyền `refund:record`, FR-PAY-09) ghi kết quả của giao dịch bị nghi, trả chi tiết đơn. Nhận `{ charged: true, transactionNo }` (mã giao dịch VNPay, 1–15 chữ số) hoặc `{ charged: false }`. Giao dịch không còn bị nghi → 409 `INVALID_TRANSITION`; không thuộc đơn → 404. Ghi nhật ký `order.payment_review`.
- `GET /admin/payment-reconciliations` (quyền `refund:record`, FR-PAY-08) → `{ data: [{ day, checked, gatewayChecked, mismatches: [{ kind, orderCode, paymentId }] }] }`, 30 ngày, mới nhất trước. `kind`: `PAID_WITHOUT_CHARGE`, `OVER_REFUNDED`, `STATUS`, `AMOUNT`, `REFUND_NOT_RECORDED`, `UNREADABLE`.
- `POST /admin/orders/{code}/transitions` nhận `{ to, reason?, trackingCode?, carrier?, restock?, version }`, trả chi tiết đơn như `GET /admin/orders/{code}`. Kiểm tra theo thứ tự:
  1. `version` khác số đang lưu → 409 `VERSION_CONFLICT`, `errors: [{ status, version }]` là số hiện tại. Hai nhân viên bấm cùng lúc thì người sau nhận lỗi này và chỉ có một dòng lịch sử (FR-ADM-07).
  2. Chuyển không có trong bảng SRS mục 3.1 → 409 `INVALID_TRANSITION`, `errors: [{ from, to }]`.
  3. Xác nhận đơn `ONLINE` chưa trả → 409 `ORDER_NOT_PAID` (BR-18).
  4. Huỷ từ `CONFIRMED` hoặc `SHIPPING` mà thiếu `reason` → 400 `VALIDATION_ERROR` ở ô `reason` (FR-ADM-06).
- Cùng transaction với lần chuyển:
  - ghi một dòng lịch sử;
  - huỷ thì trả kho (BR-09);
  - `DELIVERED` thì đặt `paymentStatus = PAID` (BR-12).
- Huỷ của khách (mục 4.5) dùng chung bước này.
- `PATCH /admin/orders/{code}/tracking` sửa mã vận đơn, trả chi tiết đơn. `version` cũ → 409 `VERSION_CONFLICT`; đơn không ở `SHIPPING` → 409 `INVALID_TRANSITION`. Đổi mã thì tăng `version` và ghi nhật ký `order.tracking`.
- Lỗi:
  - mã style trùng → 409 `STYLE_CODE_TAKEN`;
  - size đã có trong phối màu → 409 `SIZE_TAKEN`;
  - giá sai BR-02 → 400 `VALIDATION_ERROR` chỉ đúng ô `price` hoặc `salePrice`.

**Đợt mở bán** (quyền `catalog:manage`):

- `GET /admin/drops` → `{ data }`, đợt mới nhất trước; mỗi đợt `{ id, opensAt, endsAt, colorway: { id, name, styleCode, productName }, stock, orderCount }`.
- `POST` trả 201 cùng dạng. Giờ mở không ở tương lai hoặc chồng đợt khác của phối màu → 400 ở `opensAt`.
- `PATCH` sau giờ mở chỉ đổi được `endsAt`. `DELETE` trả 204, kể cả khi không có; đợt đã mở → 409 `DROP_STARTED`.

**Đánh giá** _(REV-02)_:

- `GET /admin/reviews` → phân trang, mọi đánh giá kể cả đang ẩn, mới nhất trước. Mỗi dòng: `{ id, rating, comment, isHidden, createdAt, updatedAt, product: { slug, name }, author: { fullName, email } }`. Email người viết chỉ có ở đây, để nhân viên xử lý vi phạm.
- `PATCH /admin/reviews/{id}` nhận đúng `{ "isHidden": true | false }` (trường khác → 400; nhân viên không sửa nội dung của khách), trả dòng như trên. Điểm của sản phẩm đổi trong cùng transaction (BR-21); đặt lại trạng thái đang có thì không đổi gì. Mã không tồn tại → 404.
- `GET /admin/audit-logs` → phân trang, mới nhất trước: `{ id, action, targetId, targetLabel, before, after, createdAt, actor: { fullName, email } }`. Không có đường sửa hay xoá (FR-ADM-13). `actor` và `q` không phân biệt dấu; `%` và `_` là chữ thường.
- `GET /admin/users` → `{ id, email, fullName, role, isLocked, orderCount, createdAt }`, mới đăng ký trước. `PATCH /admin/users/{id}` trả dòng như trên; sửa chính mình → 403; trao vai trò nhân viên cho email chưa xác minh → 403; bớt quản trị đang mở cuối cùng → 403; mã không có → 404. `q` không phân biệt dấu; `%` và `_` là chữ thường.
- `GET /admin/categories`, `GET /admin/sports` → `{ data: [{ id, name, slug, position, isActive, productCount, parentId? }] }`, kể cả mục đang ẩn. Tên trùng → 409 `SLUG_TAKEN`; danh mục cha không phải cấp một khác → 400 ở `parentId`.
- `GET /admin/exports/*.csv` trả file đính kèm `text/csv`, cột ngăn bằng `;` (FR-ADM-16). Mỗi lần xuất ghi một dòng nhật ký `report.export`. Đơn lấy theo ngày đặt; doanh thu theo ngày giao, tiền hoàn do đổi trả trừ vào ngày hoàn (BR-25).
- `GET /admin/uploads` → `{ enabled }`. `POST /admin/uploads` → 201 `{ uploadUrl, publicUrl }`: trình duyệt `PUT` file vào `uploadUrl` trong 5 phút, đúng `Content-Type` và dung lượng đã khai (FR-ADM-17). Chưa cấu hình R2 → 503 `UPLOAD_UNAVAILABLE`.
- `GET /admin/returns` → phân trang; mỗi dòng như yêu cầu của khách, thêm `orderCode`, `customer: { email, fullName }`, `name` của từng món, `nextStatuses` và `bankAccount` (`null` nếu đơn không cần, hoặc người xem không có quyền `refund:record`).
- `POST /admin/returns/{id}/transitions` trả dòng đã đổi. Sai thứ tự ở SRS mục 3.3 → 409 `INVALID_TRANSITION`; `RECEIVED` cộng trả kho trong cùng transaction, trừ khi gửi `restock: false`.
