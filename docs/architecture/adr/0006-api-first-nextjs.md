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
Mỗi tính năng thiết kế API trước (springdoc sinh OpenAPI từ code, kiểm tra trong CI), rồi làm giao diện Next.js **trong cùng mốc** (lát cắt dọc, từ M1). Frontend gọi API qua client TypeScript sinh từ OpenAPI. Trình duyệt chỉ thấy một domain nhờ Nginx định tuyến `/` và `/api/` ([ADR-0010](0010-nginx-edge-reverse-proxy.md)), nên không cần CORS.

*Sửa đổi 09/12/2026:* bản đầu để frontend sau M5; đổi sang làm song song để mỗi mốc ra được website demo.

## Hệ quả
(+) Backend dùng lại được cho mọi kênh; mỗi mốc có demo thật. (−) Hai codebase, hai pipeline; phải giữ version API.
