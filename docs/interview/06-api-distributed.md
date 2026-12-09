# 6. API & hệ phân tán

> Lesson: G4.01 REST · G4.02 OpenAPI · G4.10 Cache · G4.11 Message queue · G4.12 Idempotency · G9 System design · [← Bản đồ](README.md)

### REST thiết kế tốt trông thế nào?  ·  ✅ M1
- Danh từ số nhiều, kebab-case, version trên URL; đúng phương thức và mã trạng thái; lỗi cùng một hình dạng có `code` ổn định.
- **Trong STRIDE:** [API-GUIDELINES](../api/API-GUIDELINES.md); `GET /api/v1/categories/tree` có `Cache-Control: max-age=60, public`; mọi lỗi là Problem Details có `code` + `traceId`.

### API-first là gì? Đổi API thế nào để không làm hỏng client?  ·  ✅ M2
**Ý trả lời**
- Code-first: viết controller rồi để công cụ sinh spec, spec thiếu status, header, lỗi, ràng buộc. API-first: viết hợp đồng OpenAPI trước, review ở vai người dùng API, rồi mới code; viết spec buộc nghĩ hết các trường hợp lỗi.
- Spec chỉ có giá trị khi **máy** kiểm nó: lint quy ước, so với bản trên `main` để chặn thay đổi phá vỡ, và contract test kiểm code thật khớp spec. Thiếu bước cuối thì spec thành wiki bị bỏ quên.
- Thay đổi tương thích: thêm endpoint, thêm field response, thêm tham số tùy chọn. Phá vỡ: xóa/đổi tên field, đổi kiểu, thêm field request bắt buộc → làm version mới (`/v2`) và cho client thời gian chuyển. Client phải là "tolerant reader": bỏ qua field lạ.
- **Trong STRIDE:** [`openapi.yaml`](../api/openapi.yaml) + bộ luật Spectral cho quy ước riêng (envelope `data`, lỗi `problem+json`) + oasdiff trong CI ([API-GUIDELINES §10](../api/API-GUIDELINES.md), ADR-0006). Lesson: G4.02 §5.

### Contract test khác E2E và integration test thế nào?  ·  ✅ M2
**Ý trả lời**
- Contract test hỏi "hai bên còn hiểu nhau không": kiểm **hình dạng** (status, content type, field, kiểu), không kiểm nghiệp vụ. Integration test kiểm giá trị và luật; E2E chạy cả hệ thống, chậm và dễ flaky nên chỉ giữ vài luồng chính.
- Hai hướng: consumer-driven (Pact: mỗi client viết cái nó dùng, hợp với các team nội bộ) và provider so với OpenAPI (hợp với API công khai, không biết hết client).
- Matcher theo kiểu, không theo giá trị cố định; client là tolerant reader nên schema response không cấm field lạ.
- **Trong STRIDE:** hướng provider. Mọi request MockMvc trong `./mvnw verify` tự được kiểm theo `openapi.yaml` (thêm vào builder bằng `MockMvcBuilderCustomizer`, nên không test nào quên). Đổi tên `name` → `title` trong DTO là 3 test đỏ, chỉ đúng `/data/0/children/1: required property 'name' not found`. Thư viện MockMvc phổ biến (Atlassian) bị loại vì xung đột Jackson 2/3 với springdoc: chọn thư viện cũng là kiểm classpath. Lesson: G5.04 §5–7.

### Idempotency là gì? Làm thế nào cho `POST`?  ·  ⏳ M4
**Ý trả lời**
- Gọi nhiều lần cho cùng kết quả như gọi một lần. `GET`, `PUT`, `DELETE` idempotent theo định nghĩa; `POST` thì không.
- Nguy cơ thật: người dùng bấm 2 lần, client retry khi timeout (request đã thành công nhưng response bị mất).
- Cách làm: client gửi `Idempotency-Key` (UUID); server lưu key + hash request + response.
  - Key mới → xử lý, lưu cùng **transaction** với nghiệp vụ.
  - Key cũ, cùng request → trả lại response đã lưu.
  - Key cũ, request khác → 422.
  - Hai request cùng key chạy đồng thời → `INSERT … ON CONFLICT DO NOTHING`: chỉ một bên thắng.
- Có hạn (ví dụ 24 giờ).

**Trong STRIDE:** ⏳ M4 `POST /orders` (US-03 AC4); ⏳ M5 IPN VNPay idempotent theo mã giao dịch; ⏳ M6 consumer sự kiện idempotent → câu chuyện S5.

### Webhook và job định kỳ
Xem chủ đề riêng: [Job định kỳ & webhook thanh toán](07-jobs-webhooks.md).

### Retry đúng cách  ·  ⏳ M5
- Chỉ retry lỗi tạm thời (timeout, 503), không retry 4xx.
- Exponential backoff + **jitter** (tránh mọi client cùng retry một lúc).
- Retry chỉ an toàn khi thao tác **idempotent**.
- Luôn có timeout; retry lồng nhiều tầng → nhân số request (retry storm).

### Circuit breaker  ·  ⏳ M5
- Đóng → mở (lỗi vượt ngưỡng, trả lỗi ngay không gọi) → nửa mở (thử vài request) → đóng.
- Bảo vệ hệ thống khỏi chờ dịch vụ ngoài đang chết. **Trong STRIDE:** ⏳ Resilience4j cho VNPay.

### Outbox và "at-least-once"  ·  ⏳ M6
- Vấn đề: ghi DB rồi gửi message; DB commit nhưng gửi lỗi (hoặc ngược lại) → mất/thừa sự kiện.
- Outbox: ghi sự kiện vào bảng cùng transaction với nghiệp vụ; tiến trình khác đọc và gửi → **ít nhất một lần** → consumer phải idempotent.
- **Trong STRIDE:** ⏳ Event publication registry của Spring Modulith.

### Cache  ·  ✅ M1, ⏳ M2
- Cache-aside: đọc cache, miss thì đọc DB rồi ghi cache; khi dữ liệu đổi thì **xóa** cache (không cập nhật).
- Vấn đề: cache stampede (nhiều request cùng miss) → khóa/"single flight" hoặc làm mới sớm; TTL có jitter.
- **Trong STRIDE:** M1 cache 2 lớp cho menu: HTTP `Cache-Control` và `"use cache"` + `cacheLife("minutes")` ở Next.js. ⏳ M2 Redis cho trang chi tiết, xóa khi `ProductPublished`.

### Rate limiting  ·  ⏳ M4, M7
- Thuật toán: token bucket, leaky bucket, fixed/sliding window.
- **Trong STRIDE:** ⏳ M4 Nginx `limit_req` 5 request/phút cho `/api/v1/auth/` (NFR-06); ⏳ M7 rate limit theo người dùng.

### Scale ngang và bán hàng giới hạn  ·  ⏳ M8
- Stateless API sau load balancer; session nằm ở cookie/Redis, không ở bộ nhớ instance.
- Điểm nóng: một dòng tồn kho bị hàng nghìn người tranh → conditional update chịu được tới một mức; vượt nữa thì hàng đợi ảo + Redis.
- **Bằng chứng ⏳ M8:** 2.000 người tranh 200 đôi → 0 bán vượt; k6 1.000 rps.
