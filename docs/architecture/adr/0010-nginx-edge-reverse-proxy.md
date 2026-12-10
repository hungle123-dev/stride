# ADR-0010: Nginx làm edge reverse proxy ngay từ bản deploy đầu tiên

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: NFR-01, NFR-06, NFR-08, NFR-13, REL-03

## Bối cảnh
- Có hai tiến trình phục vụ người dùng: `web` (Next.js) và `api` (Spring Boot). Trình duyệt chỉ nên thấy **một domain** (tránh CORS, chung cookie `SameSite=Strict` cho refresh token).
- Cần HTTPS, nén, cache tài nguyên tĩnh, giới hạn kích thước request, chặn request quá nhanh (đăng nhập, release), và về sau là chia tải cho nhiều instance.
- Nhầm lẫn thường gặp: "Nginx chỉ cần khi scale". Thực tế nó cần ngay khi có **môi trường public**, vì đó là chỗ đặt TLS và các chính sách ở rìa hệ thống. Load balancing chỉ là một trong nhiều vai trò của nó.

## Các phương án
| Phương án | Ưu | Nhược |
|---|---|---|
| Không có proxy, mở thẳng cổng app | Đơn giản | TLS phải làm trong app; 2 domain/CORS; không có lớp chắn ở rìa |
| **Nginx** | Phổ biến nhất, nhẹ, cấu hình rõ, `limit_req`, cache, upstream LB | Tự quản lý file cấu hình |
| Caddy | TLS tự động, cấu hình ngắn | Ít gặp trong doanh nghiệp VN; module rate limit không có sẵn |
| Traefik | Tự phát hiện container | Phức tạp hơn mức cần cho 2 upstream |
| Spring Cloud Gateway | Viết bằng Java | Thêm một service JVM chỉ để định tuyến |
| Cloud LB/CDN (Cloudflare) | Có WAF, chống DDoS | Vẫn cần một proxy phía sau để định tuyến tới các app |

## Quyết định
Nginx là **điểm vào duy nhất** ở staging và production từ **M1**:

| Vai trò | Cấu hình |
|---|---|
| Định tuyến | `/api/` → `upstream api`; `/` → `upstream web`; `/media/` → object storage/CDN |
| TLS | Let's Encrypt (certbot); HTTP→HTTPS; HSTS |
| Nén, cache | gzip/brotli; `/_next/static/` cache 1 năm (immutable) |
| Bảo vệ | `client_max_body_size 10m`; `limit_req` cho `/api/v1/auth/*` (5r/m) và `/api/v1/orders` (M8: release); security headers |
| Chuyển tiếp thông tin | `X-Forwarded-For/Proto/Host`, `X-Request-Id` (Spring đặt `server.forward-headers-strategy=framework`). `X-Forwarded-Host` là `$http_host` (giữ cổng): thiếu nó thì URL tuyệt đối Spring dựng, như header `Location`, mất cổng `:8000` |
| Load balancing (M8) | `upstream api { least_conn; server api-1; server api-2; }`, health check thụ động, `proxy_next_upstream` chỉ cho GET |
| Chặn trang quản trị tạm thời | M2–M3 (chưa có đăng nhập): basic auth cho `/admin` và `/api/v1/admin/` (ADM-15), người dùng trong `deploy/nginx/auth/htpasswd` (không commit); bỏ khi có vai trò `ADMIN` ở M4 |
| Deploy không downtime (M5) | Blue-green: hai container `api-blue`/`api-green`, Nginx trỏ `upstream` vào bản mới sau khi readiness xanh, rồi `nginx -s reload` (NFR-13) |
| Tài liệu API | `/docs/` → container Swagger UI (`api-docs`) đọc `openapi.yaml`; chỉ local/staging, production không chạy nó (chốt ở M5) |
| Không làm | Logic nghiệp vụ, xác thực JWT (app làm), rate limit theo user (app làm bằng Redis) |

Local dev **không bắt buộc** có Nginx (Next.js dev server proxy `/api` sang `localhost:8080`); có profile `edge` trong compose để chạy thử giống production.

**Kubernetes (M8, tùy chọn):** dùng **Gateway API** (ví dụ NGINX Gateway Fabric hoặc Envoy Gateway), không dùng ingress-nginx (dự án cộng đồng này đã ngừng được bảo trì).

## Hệ quả
- (+) Một domain, một chỗ đặt TLS và chính sách ở rìa; app không phải lo HTTPS.
- (+) Thêm instance app chỉ cần sửa `upstream`, không đụng code.
- (−) Thêm một thành phần phải giám sát (log truy cập dạng JSON gửi về Loki ở M6).
- (−) Rate limit ở Nginx tính theo từng instance Nginx. Có nhiều Nginx thì phải dùng rate limit trong app (Redis) hoặc ở CDN.

## Xem lại khi
Chuyển hẳn sang Kubernetes, hoặc đặt CDN/WAF (Cloudflare) phía trước → Nginx lùi vào trong làm proxy nội bộ.
