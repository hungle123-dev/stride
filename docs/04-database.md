# 04. Database

| Trạng thái | Cập nhật | Quyết định liên quan |
|---|---|---|
| Đã duyệt | 2026-12-30 | [ADR-0003](adr/0003-product-colorway-sku.md), [ADR-0004](adr/0004-tien-la-so-nguyen-vnd.md), [ADR-0005](adr/0005-chong-ban-qua-ton-kho.md), [ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md) |

PostgreSQL 17. Schema được định nghĩa trong `apps/api/prisma/schema.prisma`; tài liệu này là bản mô tả cho người đọc. **Khi hai bên lệch nhau thì `schema.prisma` đúng**, và phải sửa tài liệu trong cùng PR.

## 1. ERD

```mermaid
erDiagram
    categories ||--o{ categories : "cha - con"
    categories ||--o{ products : chứa
    products ||--o{ product_sports : ""
    sports ||--o{ product_sports : ""
    products ||--|{ colorways : "có"
    colorways ||--|{ product_images : "có"
    colorways ||--|{ skus : "có"

    users ||--o{ addresses : "có"
    users ||--o{ favorites : "thích"
    users ||--o{ reviews : "viết"
    products ||--o{ reviews : ""
    products ||--o{ favorites : ""
    users ||--o{ refresh_tokens : "có"
    users ||--o{ password_resets : "xin"
    users ||--o{ recovery_codes : "giữ"
    users ||--o| carts : "có"
    carts ||--o{ cart_items : "chứa"
    skus ||--o{ cart_items : ""

    users ||--o{ orders : "đặt"
    orders ||--|{ order_items : "gồm"
    skus ||--o{ order_items : ""
    orders ||--|{ order_status_history : "ghi"
    orders ||--o{ outbox_events : "phát"
    orders ||--o{ payments : "thanh toán"
    orders ||--o{ refunds : "hoàn tiền"
    payments ||--o{ refunds : "hoàn vào giao dịch"
    orders ||--o{ order_returns : "xin trả"
    order_returns ||--|{ order_return_items : "gồm"
    skus ||--o{ order_return_items : ""
    skus ||--o{ stock_movements : "đổi tồn"
    orders ||--o{ stock_movements : ""
    order_returns ||--o| refunds : "trả hàng thì hoàn"

    colorways ||--o{ drops : "mở bán"
    drops ||--o{ orders : "mua ở đợt"
    users ||--o{ stock_alerts : "chờ hàng"
    skus ||--o{ stock_alerts : ""
    users ||--o{ audit_logs : "nhân viên làm"

    promo_codes {
        uuid id PK
        text code UK
        int percent
        int max_uses
        int used_count
        int per_user_limit
    }

    products {
        uuid id PK
        uuid category_id FK
        text name
        text slug UK
        text description
        gender gender
        jsonb attributes
        bool is_active
    }
    colorways {
        uuid id PK
        uuid product_id FK
        text style_code UK
        text name
        color_family[] colors
        int price
        int sale_price
        timestamptz released_at
        bool is_active
    }
    skus {
        uuid id PK
        uuid colorway_id FK
        text size
        int size_order
        int stock
        int reserved
        int version
    }
    orders {
        uuid id PK
        text code UK
        uuid user_id FK
        order_status status
        int subtotal
        int shipping_fee
        int discount
        string promo_code
        shipping_method shipping_method
        int total
        text idempotency_key
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid sku_id FK
        text product_name
        int unit_price
        int quantity
    }
```

## 2. Kiểu liệt kê (enum)

| Enum | Giá trị |
|---|---|
| `gender` | `MEN`, `WOMEN`, `KIDS`, `UNISEX` |
| `role` | `CUSTOMER`, `WAREHOUSE`, `SALES`, `ADMIN` |
| `color_family` | `BLACK`, `WHITE`, `GREY`, `RED`, `BLUE`, `GREEN`, `YELLOW`, `ORANGE`, `PINK`, `PURPLE`, `BROWN`, `MULTI` |
| `order_status` | `PENDING`, `CONFIRMED`, `SHIPPING`, `DELIVERED`, `CANCELLED` |
| `payment_method` | `COD`, `ONLINE` (PAY-01) |
| `payment_status` | `UNPAID`, `PAID` |
| `shipping_method` | `STANDARD`, `EXPRESS` (BR-23) |
| `carrier` | `GHN`, `GHTK`, `VIETTEL_POST`, `JT` |
| `payment_transaction_status` | `PENDING`, `SUCCEEDED`, `FAILED`, `EXPIRED` (SRS mục 3.2) |
| `outbox_event_type` | `ORDER_PLACED`, `ORDER_STATUS_CHANGED`, `PAYMENT_SUCCEEDED` (PAY-03), `PAYMENT_REFUNDED`, `PASSWORD_CHANGED`, `RETURN_UPDATED` (RET-01), `EMAIL_LINK_REQUESTED`, `STOCK_ALERT_DUE` (INF-39) |
| `return_status` | `REQUESTED`, `APPROVED`, `REJECTED`, `RECEIVED`, `REFUNDED` (SRS mục 3.3) |
| `stock_reason` | `OPENING`, `ORDER_PLACED`, `ORDER_CANCELLED`, `RETURN_RECEIVED`, `STAFF_SET`, `UNKNOWN` (BR-30) |

## 3. Bảng

Quy ước chung: khoá chính `id uuid` (sinh bằng UUIDv7 để sắp xếp được theo thời gian; PostgreSQL 17 chưa có hàm `uuidv7()`, nên Prisma Client sinh bằng `@default(uuid(7))`); mọi bảng có `created_at`, `updated_at` kiểu `timestamptz` (cả hai mặc định `now()`, để câu SQL thô cũng chèn được); riêng `outbox_events` chỉ có `created_at` vì chỉ được đánh dấu đã chuyển, không được sửa; tên bảng và cột dạng `snake_case` (Prisma map sang `camelCase` bằng `@map`).

Ràng buộc `CHECK` có tên cố định để test và log nhận ra: `skus_stock_non_negative`, `skus_version_non_negative`, `skus_reserved_non_negative`, `colorways_price_positive`, `colorways_sale_price_valid`, `colorways_colors_not_empty`, `users_email_format`, `users_full_name_not_blank`.

### 3.1. Danh mục

**`categories`**: cây danh mục, tối đa 3 tầng (Giày › Chạy bộ).

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `parent_id` | uuid | FK → categories, NULL = gốc | |
| `name` | text | NOT NULL | "Chạy bộ" |
| `slug` | text | UNIQUE | `giay-chay-bo` |
| `position` | int | default 0 | Thứ tự trong menu |

**`sports`**: `name`, `slug` UNIQUE, `position`. **`product_sports`**: `(product_id, sport_id)` là khoá chính.

**`products`**

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `category_id` | uuid | FK, NOT NULL | Thường là nút lá; lọc theo danh mục cha lấy cả nhánh |
| `name` | text | NOT NULL | "Stride Pace Runner 2" |
| `slug` | text | UNIQUE | |
| `description` | text | | |
| `gender` | gender | NOT NULL | |
| `attributes` | jsonb | default `{}` | Thuộc tính theo loại, ví dụ `{"shoeHeight":"LOW"}`. Chỉ dùng cho hiển thị và lọc phụ |
| `is_active` | bool | default true | BR-13 |
| `rating_count`, `rating_sum` | int | default 0; CHECK `products_rating_range`: count ≥ 0, count ≤ sum ≤ 5 × count | Số và tổng điểm các đánh giá **đang hiện** (BR-21), cộng trong cùng transaction với đánh giá bằng `SET x = x + Δ` (FR-REV-03). Trang danh sách đọc thẳng, không `AVG` |

**`colorways`**: một phối màu, đơn vị hiển thị trên trang danh sách.

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `product_id` | uuid | FK, NOT NULL | |
| `style_code` | text | UNIQUE | `SR2-001`; dùng trong URL `/p/{slug}/{styleCode}` |
| `name` | text | NOT NULL | "Đen/Trắng" |
| `colors` | color_family[] | NOT NULL, ≥ 1 phần tử | Để lọc theo màu |
| `price` | int | `CHECK (price > 0)` | VND |
| `sale_price` | int | `CHECK (sale_price IS NULL OR (sale_price > 0 AND sale_price < price))` | BR-02 |
| `released_at` | timestamptz | NOT NULL | Nhãn "Mới", sắp xếp "mới nhất" |
| `featured_rank` | int | NULL | Sắp xếp "nổi bật"; NULL xếp cuối |
| `is_active` | bool | default true | |
| `position` | int | | Thứ tự phối màu trong trang chi tiết |
| `search_text` | text | NOT NULL | Tên mẫu, màu, mã, danh mục, giới tính, môn đã bỏ dấu; trigger `colorways_search_text` ghi, các trigger trên `products`, `categories`, `sports`, `product_sports` tính lại khi đổi tên hay đổi môn |

**`product_images`**: `colorway_id` FK, `url`, `alt` NOT NULL (WCAG), `position`.

**`skus`**

| Cột | Kiểu | Ràng buộc | Ghi chú |
|---|---|---|---|
| `colorway_id` | uuid | FK, NOT NULL | |
| `size` | text | NOT NULL; UNIQUE `(colorway_id, size)` | `"42"`, `"42.5"`, `"M"`, `"ONE_SIZE"` |
| `size_order` | int | NOT NULL | Để sắp xếp: "S" < "M" < "L"; "40" < "40.5" |
| `is_active` | bool | default true | BR-13: size đã ẩn không hiện, không mua được |
| `stock` | int | `CHECK (stock >= 0)` | **BR-03 được database bảo vệ**, không chỉ code |
| `version` | int | default 0 | Tăng mỗi lần `stock` đổi (ADR-0005) |
| `reserved` | int | default 0 | Đã đặt nhưng chưa rời kho (BR-31); trên kệ = `stock + reserved` |

Hệ size: giày EU 36–47 (có nửa size), quần áo `XS`–`XXL`, phụ kiện `ONE_SIZE`. Bảng quy đổi size là nội dung tĩnh của web.

### 3.2. Người dùng

**`users`**: `email` (citext, UNIQUE), `password_hash`, `full_name`, `role` default `CUSTOMER`, `totp_secret` (đã mã hoá AES-256-GCM), `totp_enabled_at`, `totp_last_step` (mã đã dùng không dùng lại), bảng `recovery_codes` (`user_id`, `code_hash`, `used_at`) giữ bản băm của mã dự phòng (FR-AUTH-16), `locked_at` NULL (khác NULL: đang bị khoá, FR-ADM-14), `search_text` (tên và email đã bỏ dấu, trigger `users_search_text` ghi; trang đơn hàng, khách hàng và nhật ký lọc theo cột này).

**`refresh_tokens`**

| Cột | Ghi chú |
|---|---|
| `user_id` | FK |
| `token_hash` | UNIQUE. SHA-256 của token; **không lưu token gốc** |
| `family_id` | uuid. Các token sinh ra từ cùng một lần đăng nhập; phát hiện dùng lại thì thu hồi cả family (FR-AUTH-04) |
| `expires_at`, `revoked_at`, `replaced_by_id` | |
| `family_created_at` | timestamptz. Lúc đăng nhập; phiên kết thúc 30 ngày sau đó (FR-AUTH-04) |
| `user_agent`, `ip` | Để khách xem các thiết bị đang đăng nhập |

**`password_resets`**: link một lần gửi qua email. `user_id`, `purpose` (`RESET_PASSWORD`, `VERIFY_EMAIL`), `token_hash` UNIQUE NULL, `expires_at`, `sent_at`, `used_at`. Vừa là yêu cầu vừa là hàng đợi: API ghi dòng chưa có token, worker sinh token lúc gửi email và chỉ lưu SHA-256. Job dọn xoá dòng đã hết hạn. `users.email_verified_at` NULL nghĩa là chưa xác minh.

**`addresses`**: `user_id`, `recipient_name`, `phone`, `province`, `district`, `ward`, `street`, `is_default`. Mỗi user có tối đa một `is_default = true`, đảm bảo bằng partial unique index. `district` để trống với địa chỉ mới (bỏ cấp quận, huyện từ 1/7/2025); đơn chụp địa chỉ cũng vậy. Danh sách tỉnh và phường là file tĩnh của web (`public/dia-gioi/`, từ kho `thanglequoc/vietnamese-provinces-database`, MIT); API không đối chiếu.

**`favorites`**: khoá chính `(user_id, product_id)`, `created_at`. Yêu thích theo sản phẩm, không theo phối màu. Khoá chính làm thêm lại thành không đổi gì (`ON CONFLICT DO NOTHING`, FR-FAV-01). Tối đa 100 dòng mỗi khách (BR-22), kiểm trong service dưới khoá dòng `users` như sổ địa chỉ; không có CHECK vì CHECK không đếm được nhiều dòng. Sản phẩm bị ẩn thì dòng vẫn giữ, chỉ không hiện. FK `ON DELETE CASCADE` cả hai phía. Không có index riêng: mỗi khách tối đa 100 dòng, đếm và sắp theo `created_at` trên phần đầu khoá chính là đủ.

**`reviews`**: `product_id`, `user_id`, UNIQUE `(product_id, user_id)` (một khách một đánh giá, BR-20), `rating` smallint CHECK `reviews_rating_range` 1–5, `comment` text NULL CHECK `reviews_comment_length` ≤ 2.000 ký tự, `is_hidden` (BR-21). Viết, sửa, xoá, ẩn khoá dòng đánh giá (`FOR UPDATE`) trước khi đổi điểm của sản phẩm, để khách xoá và nhân viên ẩn cùng lúc không trừ điểm hai lần. FK `ON DELETE CASCADE` cả hai phía.

**`stock_movements`** (BR-30): sổ kho, chỉ ghi thêm. `sku_id`, `delta`, `stock_after`, `reason`, `order_id`, `actor_id`, `created_at`. Trigger `skus_stock_movement` ghi một dòng mỗi lần `skus.stock` đổi, nên seed, sửa tay bằng psql hay bản API cũ lúc deploy cũng không lọt. Trigger hoãn tới lúc commit vì đặt đơn trừ kho trước khi có mã đơn. App chỉ gắn nhãn (`set_config('stride.stock_change', …, true)`, hết hiệu lực khi transaction kết thúc); không gắn thì lý do là `UNKNOWN`. Vai `stride_app` không sửa, xoá được. Index `(sku_id)`.

**`daily_sales`**: `day` (khoá chính, ngày Việt Nam), `revenue`, `orders`. Worker chốt mọi ngày đã qua, kể cả ngày không bán gì; trang tổng quan đọc bảng này cho ngày đã chốt và tính trực tiếp phần còn lại. Chốt một lần là đủ vì số của ngày cũ không đổi (BR-25). Xoá cả bảng thì worker dựng lại từ đơn.

### 3.3. Giỏ hàng

**`carts`**: `user_id` UNIQUE, tạo khi khách thêm món đầu tiên. **`cart_items`**: khoá chính `(cart_id, sku_id)`, `quantity` có CHECK `cart_items_quantity_range` (1–5, BR-10), index `sku_id` (FK). Không lưu giá: giá luôn tính lại (FR-CART-04).

### 3.4. Đơn hàng

**`orders`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `code` | text UNIQUE | `STR-261222-7KQ2MX` (FR-ORD-06) |
| `user_id` | uuid FK | |
| `status` | order_status | default `PENDING` |
| `payment_method`, `payment_status` | enum | |
| `subtotal`, `shipping_fee`, `total` | int | `CHECK (total = subtotal - discount + shipping_fee)` |
| `promo_code`, `discount` | text, int | Bản chụp mã đã dùng (null khi không dùng) và số tiền giảm (BR-24); `CHECK (0 <= discount <= subtotal)` |
| `shipping_method` | enum `shipping_method` | `STANDARD` (mặc định) hoặc `EXPRESS` (BR-23) |
| `ship_recipient_name`, `ship_phone`, `ship_province`, `ship_district`, `ship_ward`, `ship_street` | text | **Bản chụp** địa chỉ (BR-11) |
| `note` | text | ≤ 500 ký tự |
| `idempotency_key` | text | UNIQUE `(user_id, idempotency_key)` (FR-ORD-04) |
| `request_hash` | text | SHA-256 của body; khác thì trả `IDEMPOTENCY_KEY_REUSED` |
| `version` | int | Chống hai nhân viên cùng chuyển trạng thái (FR-ADM-07) |
| `cancelled_at`, `cancel_reason` | | |
| `tracking_code` | TEXT NULL | Mã vận đơn, nhân viên nhập khi giao (FR-ORD-14) |
| `carrier` | `carrier` NULL | Hãng vận chuyển, để dựng link tra cứu; đơn cũ để trống |

Ràng buộc trên `orders`: `orders_total_sum` (`total = subtotal - discount + shipping_fee`), `orders_discount_range`, `orders_amounts_nonnegative`, `orders_code_format` (`^STR-[0-9]{6}-[2-9A-HJ-NP-Z]{6}$`), `orders_note_length` (≤ 500), `orders_cancelled_at_matches_status` (có `cancelled_at` khi và chỉ khi `CANCELLED`). `user_id` là `ON DELETE RESTRICT`: không xoá được người dùng đã có đơn.

**`promo_codes`** (BR-24): `code` (unique, chữ hoa và số, 3–20 ký tự), `percent` (CHECK 1–90), `max_uses` (≥ 1), `used_count`, `per_user_limit` (NULL: không giới hạn; CHECK `promo_codes_per_user_limit_positive`; đếm từ `orders` chưa huỷ của khách, không cần bảng riêng), `expires_at`, `is_active`, `version`, `created_at`, `updated_at`. Lượt được lấy bằng `UPDATE … WHERE used_count < max_uses` trong transaction đặt hàng; thứ tự khoá luôn là đơn → SKU → mã. Đơn chỉ chụp chuỗi `code`, không khoá ngoại.

**`order_items`**: `order_id`, `sku_id` (FK, `ON DELETE RESTRICT`), bản chụp `product_name`, `colorway_name`, `style_code`, `size`, `image_url`, `unit_price`, `quantity`, `line_total`. CHECK `order_items_line_total` (`line_total = unit_price * quantity`), `order_items_quantity_range` (1–5), `order_items_unit_price_positive`. UNIQUE `(order_id, sku_id)`: một đơn không lặp size.

`orders.delivered_at`: lúc giao, do trigger `order_status_history_delivered_at` ghi khi lịch sử thêm dòng `DELIVERED`.

**`refunds`** (BR-27): mỗi dòng là một lần hoàn tiền. `order_id`, `payment_id` (NULL với đơn COD), `return_id` (NULL nếu không do trả hàng; UNIQUE), `amount` > 0, `created_by`, `created_at` (ngày trừ doanh thu, BR-25). Ghi khi đang giữ khoá đơn, tổng hoàn không vượt số đã thu.

**`order_status_history`**: `order_id`, `from_status` (NULL ở dòng đầu tiên), `to_status`, `changed_by_user_id` (NULL khi hệ thống đổi, ví dụ huỷ đơn quá hạn thanh toán, BR-14), `reason`, `created_at` (FR-ORD-11). Chỉ thêm, không sửa, không xoá: trigger `order_status_history_no_update_delete` từ chối mọi `UPDATE` và `DELETE`, kể cả câu SQL chạy tay.

**`order_returns`** (FR-RET-01): `order_id` (FK, cascade), `status`, `reason`, `note` (lý do từ chối), `refund_amount` (chốt lúc gửi, BR-28), `bank_name`, `bank_account`, `bank_holder` (đơn COD; cả ba cùng có hoặc cùng NULL, CHECK `order_returns_bank_check`; tự xoá 30 ngày sau khi yêu cầu đóng, FR-RET-03), `created_at`, `updated_at`. **`order_return_items`**: khoá chính (`return_id`, `sku_id`), `sku_id` (FK, `ON DELETE RESTRICT`), `quantity` (CHECK > 0). Tạo yêu cầu khoá đơn trước nên không trả quá số đã mua; đổi trạng thái là `UPDATE … WHERE status = <cũ>` nên hàng chỉ nhập kho một lần.

**`stock_alerts`** (FR-NTF-05): khoá chính (`user_id`, `sku_id`), `sent_at` (NULL là còn chờ), `created_at`; cascade theo người dùng và SKU. Worker quét mỗi phút các dòng còn chờ mà `stock > 0`, đặt `sent_at` bằng `UPDATE … WHERE sent_at IS NULL` rồi mới gửi.

**Khoá lạc quan ở màn sửa:** `products`, `colorways`, `promo_codes` có `version` (mặc định 0), tăng mỗi lần quản trị sửa; lưu bằng số cũ thì 409, để hai người cùng sửa không đè nhau.

**`audit_logs`** (FR-ADM-13): `actor_id`, `action` (`<đối tượng>.<việc>`), `target_id`, `target_label` (tên đọc được lúc ghi), `before`, `after` (JSONB, NULL được), `created_at`. Chỉ thêm: trigger `audit_logs_no_update_delete`, như `order_status_history`.

**`categories`, `sports`** có `is_active` (FR-ADM-15): false thì không vào menu và bộ lọc, sản phẩm vẫn bán. Danh mục con của mục đang ẩn cũng không hiện.

**`drops`** (FR-DROP-01, [ADR-0026](adr/0026-giu-suat-bang-don-chua-tra.md)): `colorway_id` (FK, `ON DELETE RESTRICT`), `opens_at`, `ends_at` (CHECK `drops_window_check`), `created_at`; index `(colorway_id, ends_at)`. `orders.drop_id` (NULL với đơn thường) cùng `user_id` là UNIQUE `orders_drop_id_user_id_key`: mỗi tài khoản một đơn mỗi đợt, kể cả đơn đã huỷ.

### 3.5. Outbox

**`outbox_events`** (FR-NTF-01, [ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md)): `type`, `order_id` (FK, `ON DELETE RESTRICT`; NULL với `EMAIL_LINK_REQUESTED`, `STOCK_ALERT_DUE`, CHECK `outbox_events_order_id_check`), `payload` (jsonb, CHECK `outbox_events_payload_object`: phải là object), `trace_parent` (trace của request ghi sự kiện, [ADR-0025](adr/0025-trace-bang-opentelemetry-va-tempo.md)), `created_at`, `dispatched_at` (NULL khi chưa chuyển sang hàng đợi). `id` cũng là `jobId` trong BullMQ.

- Ghi trong cùng transaction với thay đổi của đơn: đặt hàng ghi `ORDER_PLACED` (payload `{}`); mỗi lần chuyển trạng thái ghi `ORDER_STATUS_CHANGED` (payload `{ from, to, reason }`). Transaction rollback thì không có sự kiện.
- Link đặt lại mật khẩu, xác minh email ghi `{ tokenId }`; báo có hàng ghi `{ userId, skuId }`. Token tạo lúc gửi, nên không nằm trong database dạng gốc hay trong Redis.
- Payload chỉ mang điều vừa xảy ra; worker đọc phần còn lại từ đơn, vốn là bản chụp không đổi (BR-11).
- Worker xoá sự kiện đã chuyển quá 7 ngày, mỗi giờ một lần. Sự kiện chưa chuyển không bao giờ bị xoá.

### 3.6. Thanh toán

**`payments`** (FR-PAY-01, SRS mục 3.2): mỗi dòng là một lần khách thanh toán online một đơn. `order_id` (FK, `ON DELETE RESTRICT`), `amount` (VND, bằng `orders.total` lúc tạo; CHECK `payments_amount_positive`), `status` (mặc định `PENDING`), `gateway_transaction_no` (`vnp_TransactionNo` VNPay cấp khi có kết quả, cần khi hoàn tiền tay ở cổng, BR-17), `last_checked_at` (lần đối soát gần nhất, FR-PAY-06), `suspect_at` (VNPay trừ tiền nhưng nghi ngờ, FR-PAY-04), `refunded_at` và `refunded_by` (FK `users`, `ON DELETE RESTRICT`; nhân viên ghi nhận đã hoàn, BR-27), `created_at`, `updated_at`. `id` viết liền không gạch là `vnp_TxnRef` gửi sang VNPay.

- Đơn `ONLINE` và giao dịch `PENDING` đầu tiên ghi trong cùng transaction với đặt hàng. Đơn COD không có dòng nào.
- Một đơn có thể có nhiều giao dịch (thanh toán lại, FR-PAY-05), nhưng tối đa một `PENDING`: unique index một phần `payments_one_pending_per_order`. Thanh toán lại phải chuyển giao dịch cũ sang `EXPIRED` trước khi thêm giao dịch mới.
- Hạn thanh toán không lưu: tính từ `orders.created_at` cộng `PAYMENT_TTL` (BR-14).
- Mọi luồng đụng cả đơn lẫn giao dịch khoá **đơn trước, giao dịch sau** (`FOR NO KEY UPDATE`), để không deadlock: IPN và đối soát (SRS mục 3.2), job huỷ đơn quá hạn (FR-PAY-07), thanh toán lại (FR-PAY-05). Thanh toán lại vừa tạo giao dịch mới nên không thể khoá giao dịch trước: yêu cầu đến sau khoá được giao dịch mới rồi chờ đơn, trong khi yêu cầu kia giữ đơn và chờ giao dịch đó. Ghi nhận đã trả tăng `orders.version`, nên một lần huỷ đã đọc đơn lúc chưa trả không còn khớp và bỏ qua.

**`payment_reconciliations`** (FR-PAY-08): mỗi dòng là kết quả đối soát một ngày, worker ghi. `day` (DATE, khoá chính, ngày Việt Nam), `checked` (số giao dịch đã so với cổng), `gateway_checked` (`false`: chưa hỏi hết, làm lại ở lần chạy sau), `mismatches` (JSONB, mảng `{ kind, orderCode, paymentId }`), `updated_at`. Lệch để trong JSONB vì chỉ đọc nguyên cả ngày, không lọc theo từng dòng.

## 4. Index

Mỗi index gắn với một truy vấn cụ thể. Không thêm index "phòng khi cần" (bài G4.05).

| Bảng | Index | Phục vụ |
|---|---|---|
| `categories` | `(parent_id)` | Dựng cây, lấy danh mục con (FR-CAT-02) |
| `product_sports` | `(sport_id)` | Lọc theo môn |
| `product_images` | `(colorway_id, position)` | Ảnh theo thứ tự của một phối màu |
| `colorways` | `(product_id)` | Trang chi tiết |
| `colorways` | `(is_active, released_at DESC)` | Danh sách sắp theo mới nhất |
| `colorways` | GIN `(colors)` | Lọc theo màu (`colors && $1`) |
| `colorways` | GIN trigram `(search_text)` | Tìm kiếm của khách (FR-CAT-06) |
| `products` | `(category_id, gender) WHERE is_active` | Lọc theo danh mục và giới tính |
| `skus` | UNIQUE `(colorway_id, size)` | Trang chi tiết, tính "hết hàng". Cột đầu là `colorway_id` nên không cần index riêng |
| `skus` | `(size, colorway_id) WHERE stock > 0` | FR-CAT-04: lọc size còn hàng |
| `orders` | `(user_id, created_at DESC)` | Lịch sử đơn của khách |
| `orders` | `(status, created_at DESC)` | Danh sách đơn ở trang quản trị |
| `orders` | `(created_at DESC, id DESC)` | Danh sách đơn mới nhất, không lọc trạng thái |
| `orders` | GIN trigram `(code)` | Tìm đơn theo một phần mã (FR-ADM-09) |
| `orders` | `(delivered_at) INCLUDE (id, subtotal, discount) WHERE delivered_at IS NOT NULL` | Doanh thu và bán chạy theo ngày giao (BR-25, BR-26), đọc thẳng từ index |
| `outbox_events` | `(created_at) WHERE dispatched_at IS NULL` | Relay lấy sự kiện chưa chuyển, cũ nhất trước. Sự kiện đã chuyển chiếm gần hết bảng nên không nằm trong index |
| `outbox_events` | `(order_id)` | Sự kiện của một đơn; FK `ON DELETE RESTRICT` |
| `payments` | `(order_id)` | Giao dịch của một đơn; FK `ON DELETE RESTRICT` |
| `payments` | UNIQUE `(order_id) WHERE status = 'PENDING'` | Tối đa một giao dịch đang chờ mỗi đơn (SRS mục 3.2) |
| `payments` | `(order_id) WHERE status = 'SUCCEEDED' AND refunded_at IS NULL` | Tìm đơn bị thu hai lần ở mỗi lần mở trang tổng quan |
| `refunds` | `(order_id)`, `(payment_id)` | Tính số đã hoàn của đơn khi ghi một lần hoàn; FK |
| `refunds` | UNIQUE `(return_id)` | Một yêu cầu đổi trả chỉ hoàn một lần |
| `refunds` | `(created_at)` | Trừ tiền hoàn vào doanh thu ngày hoàn (BR-25) |
| `refresh_tokens` | `(user_id) WHERE revoked_at IS NULL` | Thu hồi mọi phiên |
| `refresh_tokens` | `(family_id)` | Thu hồi cả family khi token bị dùng lại (FR-AUTH-04) |
| `addresses` | UNIQUE `(user_id) WHERE is_default` | FR-AUTH-06: tối đa một địa chỉ mặc định |
| `reviews` | UNIQUE `(product_id, user_id)` | BR-20; tìm đánh giá của một khách cho một sản phẩm |
| `reviews` | `(product_id, created_at DESC, id) WHERE NOT is_hidden` | FR-REV-02: đánh giá đang hiện, mới nhất trước; đếm theo số sao |

Extension: `unaccent` (migration `search_unaccent`, CAT-05) cho tìm kiếm không dấu; `pg_trgm` (migration `colorway_search_text`, CAT-09) cho chỉ mục của `colorways.search_text`; `fuzzystrmatch` (migration `colorway_search_sports`, CAT-12) cho từ gõ sai một chữ; `citext` (migration `accounts`, AUTH-01) cho email; `pg_stat_statements` (INF-45) để tìm câu chậm.

Trước khi gộp PR thêm truy vấn mới vào luồng nóng, chạy `EXPLAIN ANALYZE` với dữ liệu seed lớn và dán kết quả vào PR.

## 5. Truy vấn then chốt

**Trừ kho khi đặt hàng** (FR-ORD-02). Mỗi SKU một câu, theo thứ tự `id` tăng dần, trong một transaction:

```sql
UPDATE skus
SET    stock = stock - $qty, reserved = reserved + $qty, version = version + 1, updated_at = now()
WHERE  id = $skuId AND stock >= $qty;
-- 0 dòng bị ảnh hưởng ⇒ không đủ hàng ⇒ ROLLBACK cả đơn
```

**Nhân viên đặt tồn kho** (FR-ADM-03): khoá dòng, so `version` nhân viên đang thấy, rồi mới ghi.

```sql
SELECT stock, version FROM skus WHERE id = $skuId FOR NO KEY UPDATE;
-- version khác số gửi lên ⇒ VERSION_CONFLICT kèm số hiện tại
UPDATE skus SET stock = $newStock, version = version + 1, updated_at = now() WHERE id = $skuId;
```

**Chuyển trạng thái đơn** (FR-ORD-10, FR-ADM-06, 07): khách, nhân viên và job nền đi chung một đường. Khoá dòng đơn (`FOR NO KEY UPDATE`), kiểm theo máy trạng thái (và `version` với nhân viên), rồi mới ghi. Cùng transaction:

- thêm một dòng `order_status_history`, một sự kiện outbox;
- rời kho (`SHIPPING`) hoặc huỷ: `reserved = reserved - $qty`;
- huỷ: cộng lại `stock` theo `sku_id` tăng dần (trừ khi hàng mất trên đường, BR-09), trả lượt mã, cho giao dịch đang chờ thành `EXPIRED`;
- `DELIVERED`: `payment_status = 'PAID'` (BR-12).

**Relay outbox** (FR-NTF-01). Worker chạy mỗi giây, từng lô 100 sự kiện, mỗi lô một transaction:

```sql
SELECT id, type, order_id, payload FROM outbox_events
WHERE  dispatched_at IS NULL
ORDER  BY created_at, id
LIMIT  100
FOR NO KEY UPDATE SKIP LOCKED;
-- đẩy cả lô vào BullMQ với jobId = id, rồi:
UPDATE outbox_events SET dispatched_at = now() WHERE id = ANY($ids);
```

- `SKIP LOCKED`: hai worker chạy cùng lúc thì mỗi bên lấy những dòng bên kia chưa khoá, không chờ nhau, không lấy trùng.
- Đẩy lỗi (Redis hỏng) thì rollback, sự kiện nằm lại cho lần sau.
- Chết sau khi đẩy mà trước khi commit thì lần sau đẩy lại cùng `jobId`. BullMQ bỏ qua jobId đã có, vì job đã xong được giữ 7 ngày.

## 6. Migration

- Dùng `prisma migrate`. Mỗi thay đổi schema là một migration trong `prisma/migrations/`, **được commit**, và không sửa migration đã gộp vào `main`.
- `pnpm db:migrate` (dev: tạo và chạy migration, rồi sinh lại Prisma Client; Prisma 7 không tự sinh) · `prisma migrate deploy` (CI, staging, integration test: chỉ chạy).
- Muốn chỉ tạo file migration để thêm SQL tay: `pnpm --filter api exec prisma migrate dev --create-only --name <tên>`.
- Ràng buộc Prisma không biểu diễn được (CHECK, partial index, GIN, citext) viết bằng SQL trong file migration, kèm comment trỏ về tài liệu này.
- Thay đổi phá vỡ tương thích (đổi tên hoặc xoá cột) làm theo kiểu **expand → migrate → contract**, qua ít nhất 2 lần deploy (bài G4.08).

## 7. Dữ liệu mẫu (seed)

`pnpm db:seed` tạo dữ liệu **cố định** (không ngẫu nhiên, để chạy lại cho ra cùng kết quả):
- Cây danh mục: Giày (Lifestyle, Chạy bộ, Bóng đá, Bóng rổ, Tập luyện) · Quần áo (Áo, Quần short, Quần dài & legging, Áo khoác, Hoodie) · Phụ kiện (Balo & túi, Tất, Mũ).
- 6 môn thể thao. 118 sản phẩm, 287 phối màu, đủ size; có hàng sale, hàng hết size, hàng mới.
- Mỗi sản phẩm có lời giới thiệu, công dụng, chất liệu (`seed/product-copy.ts`), ghi vào `description` thành ba dòng. Thêm mẫu hàng mà quên viết thì seed báo lỗi.
- Mẫu mới thêm vào cuối `seed/extra-product-lines.ts`: chèn lên trước thì giá, tồn kho của mẫu cũ đổi theo.
- Tài khoản `admin@stride.local` và `customer@stride.local` (mật khẩu chỉ dùng ở máy dev, lấy từ `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_PASSWORD`; mẫu trong `.env.example`). Chạy lại seed chỉ băm lại khi mật khẩu trong `.env` đã đổi.
- Tuỳ chọn `SEED_SCALE=large` sinh 2.000 phối màu / 26.103 SKU để đo NFR-01. Bản này chỉ lặp 51 mẫu đầu, để số đo cũ vẫn so được.

Cách giữ seed cố định (`apps/api/prisma/seed/`):
- **id suy ra từ khoá** bằng UUID v5 (`colorway:SR2-001`, `sku:SR2-001:42`), nên chạy lại không sinh id mới. Dòng seed vì vậy không phải UUIDv7, nhưng dòng do ứng dụng tạo thì vẫn là UUIDv7.
- **Số giả ngẫu nhiên có seed cố định** (mulberry32); mọi thời điểm tính từ mốc `SEED_ANCHOR` = 2026-12-22. Nhãn "Mới" vì vậy hết dần sau một tháng; test không được dựa vào seed (07-test-plan mục 3).
- **Ghi bằng `INSERT … ON CONFLICT DO UPDATE`** theo lô: chạy lại thì ghi đè dòng seed về giá trị gốc, không xoá dữ liệu khác (đơn hàng sau này vẫn còn).
- Seed không xoá dòng thừa. Muốn về đúng trạng thái seed: `docker compose down -v`, `pnpm infra:up`, `pnpm db:migrate`, `pnpm db:seed`.

Ở production (INF-26) seed chạy một lần lúc dựng VPS, bằng bản đã biên dịch trong image (`node dist-seed/prisma/seed.js`, [08](08-operations.md#dựng-vps-từ-đầu)). Khi `NODE_ENV=production` seed chỉ tạo một admin: email lấy từ `SEED_ADMIN_EMAIL`, mật khẩu từ `SEED_ADMIN_PASSWORD` theo cùng luật với đăng ký (FR-AUTH-01: 8–72 ký tự, không phải mật khẩu phổ biến), cả hai truyền lúc chạy hoặc ghi tạm vào `.env` rồi xoá; không có hai tài khoản `@stride.local`. Seed ghi đè giá và tồn kho của dữ liệu mẫu, nên ở production nó chỉ nạp vào database chưa có sản phẩm (muốn ép phải đặt `SEED_FORCE=1`).
