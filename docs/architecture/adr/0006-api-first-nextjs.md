# ADR-0006: API-first, frontend Next.js SSR

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: NFR-07/08 (SEO, LCP), BA-REVIEW Q2

## Bối cảnh
PLP/PDP cần SEO (render phía server) và nhanh. Trọng tâm portfolio là backend, nhưng sản phẩm phải là **một website dùng được** sau mỗi mốc. Có kế hoạch thêm kênh khác (AI agent, có thể cả app).

## Các phương án
| Phương án | Nhược |
|---|---|
| Thymeleaf SSR trong cùng app | UI tương tác kém; trộn lẫn FE/BE |
| React SPA thuần | SEO kém |
| **Next.js SSR/ISR gọi REST API** | Thêm một codebase |

## Quyết định
Mỗi tính năng thiết kế API trước (API-first, xem mục *API-first từ M2* bên dưới), rồi làm giao diện Next.js **trong cùng mốc** (lát cắt dọc, từ M1). Frontend gọi API qua client TypeScript sinh từ OpenAPI. Trình duyệt chỉ thấy một domain nhờ Nginx định tuyến `/` và `/api/` ([ADR-0010](0010-nginx-edge-reverse-proxy.md)), nên không cần CORS.

*Sửa đổi 09/12/2026:* bản đầu để frontend sau M5; đổi sang làm song song để mỗi mốc ra được website demo.

### API-first từ M2 (sửa đổi 09/12/2026)
Bản đầu ghi "API-first" nhưng lại để springdoc sinh spec từ code, tức là **code-first** (G4.02 §5). M1 thực tế làm code-first. Từ M2 làm API-first thật, theo quy trình của G4.02 §5.3:

1. Viết/sửa `docs/api/openapi.yaml` trước, trên nhánh của tính năng: đủ status, header (`Location`), lỗi Problem Details, ví dụ.
2. PR chỉ chứa spec được review trước khi code (tự review ở vai người dùng API: frontend, sau này agent).
3. CI lint spec theo [API-GUIDELINES](../../api/API-GUIDELINES.md) và chặn thay đổi phá tương thích so với `main`.
4. Frontend làm song song: sinh kiểu TypeScript từ spec, dùng mock server khi API thật chưa xong.
5. Viết controller, service, domain.
6. Contract test trong CI: gọi API thật, kiểm status, header, body khớp spec. Thiếu bước này thì spec lại thành tài liệu bị bỏ quên.

**Không** sinh code server từ spec: code sinh ra đi ngược kiến trúc phân tầng (G3.07). springdoc (spec sinh từ code) bị bỏ ở M2-02c, xem bên dưới. Công cụ cụ thể (lint, kiểm thay đổi phá vỡ, contract test, mock) chọn và dựng khi bắt đầu M2. Endpoint `GET /api/v1/categories/tree` của M1 được viết spec bù.

*Công cụ (09/12/2026, M2-01):* lint bằng **Spectral** (luật trong `docs/api/.spectral.yaml`), chặn thay đổi phá vỡ bằng **oasdiff** (GitHub Action, ghim theo SHA, tắt upload lên oasdiff.com). Cả hai chạy trong job CI `API spec lint & breaking changes`. Kiểu TypeScript (`openapi-typescript`) và contract test làm ở M2-02. Chi tiết: [API-GUIDELINES §10](../../api/API-GUIDELINES.md).

*Contract test (09/12/2026, M2-02b):* bước 6 dùng `networknt/json-schema-validator` (dialect OpenAPI 3.1), gắn vào **mọi** request MockMvc bằng `MockMvcBuilderCustomizer`. Kiểm trên MockMvc trong `./mvnw verify`, không dựng server riêng: nhanh, và đã chạy hết filter và exception handler thật.

*Một spec duy nhất (09/12/2026, M2-02c):* bỏ springdoc khỏi backend. Swagger UI là container `swaggerapi/swagger-ui` trong compose, đọc thẳng `docs/api/openapi.yaml` (mount chỉ đọc), Nginx chuyển `/docs/` tới nó. Lý do: (1) spec sinh từ code là bản thứ hai, kém hơn, dễ xem nhầm; (2) backend không phải mang thư viện tài liệu và cờ tắt nó ở production; (3) không phải đưa `docs/` vào build context của image backend. Mất bước tùy chọn "so spec springdoc với spec thiết kế" (G4.02 §5.3 bước 6), nhưng contract test đã kiểm chặt hơn.

## Hệ quả
(+) Backend dùng lại được cho mọi kênh; mỗi mốc có demo thật; viết spec trước buộc nghĩ hết các trường hợp lỗi trước khi code. (−) Hai codebase, hai pipeline; phải giữ version API; phải giữ code khớp spec bằng contract test.
