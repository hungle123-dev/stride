# ADR-0014: Deploy lên một VPS bằng Docker Compose, sau Cloudflare và Nginx

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-23
- **Story:** INF-24 (image), INF-25 (Nginx), INF-26 (Compose production), INF-27 (CI/CD), NTF-03 (email), INF-30 (backup)

## Bối cảnh

M6 đưa Stride lên chạy thật để M7 đo hiệu năng trên máy thật thay vì máy dev. Ràng buộc:

- Một VPS có sẵn của chủ dự án: 2 vCPU loại burstable, 4 GB RAM, Ubuntu 24.04. Tên miền có sẵn, DNS ở Cloudflare (gói Free).
- Chi phí gần bằng 0: chỉ dùng gói miễn phí của dịch vụ ngoài.
- Một người vận hành: càng ít thành phần phải tự lo càng tốt; mọi bước phải lặp lại được từ repo và runbook.
- Repo công khai: không có IP, secret hay cấu hình riêng của máy chủ trong repo.
- Tiến trình API và worker đã tách sẵn (ADR-0011); cấu hình hoàn toàn qua biến môi trường (NFR-10).

## Các lựa chọn đã cân nhắc

**Cách chạy trên VPS**

1. **Docker Compose:** (+) cùng một file mô tả mọi thành phần, giống môi trường dev; (−) một máy, không tự chuyển sang máy khác khi máy hỏng.
2. **Kubernetes (k3s):** (+) học được nhiều; (−) tốn RAM và công vận hành cho một máy 4 GB.
3. **Chạy thẳng bằng systemd:** (+) nhẹ nhất; (−) cài PostgreSQL, Redis, Node tay trên máy, khó dựng lại.

**Image**

1. **Một image cho API, worker và `migrate deploy`**, có Prisma CLI: (+) một tag cho mọi tiến trình, mọi dependency ghim theo lockfile; (−) image khoảng 930 MB, phần lớn là Prisma CLI.
2. **Hai image** (chạy và migrate): (+) image chạy nhỏ hơn khoảng một nửa; (−) hai tag phải đi cùng nhau, Prisma CLI cài ngoài lockfile hoặc phải thêm một bước `pnpm deploy`.

**Trả file web và đưa traffic vào**

1. **Nginx trong Compose của Stride**, trả file tĩnh và chuyển `/api/` sang API.
2. **API trả luôn file tĩnh** (phương án ở 03 mục 2): (+) bớt một thành phần; (−) Node phải làm TLS, nén, cache header, giới hạn body, những việc Nginx làm sẵn và rẻ hơn.
3. **Một Nginx chung cho cả VPS** chia theo subdomain: (+) dễ thêm dự án khác; (−) thêm một Compose phải quản lý khi hiện chỉ có Stride.

**HTTPS giữa Cloudflare và VPS**

1. **Cloudflare Origin CA, SSL Full (strict):** (+) chứng chỉ 15 năm, không cần gia hạn; (−) chỉ Cloudflare tin, tắt proxy là trình duyệt báo lỗi.
2. **Let's Encrypt + certbot (DNS challenge):** (+) mọi trình duyệt tin; (−) thêm API token của Cloudflare trên VPS và một job gia hạn 90 ngày.

**Deploy**

1. **GitHub Actions build, đẩy image lên GHCR, SSH vào VPS chạy migrate và `docker compose up`.**
2. **Build ngay trên VPS:** (−) build tốn RAM và CPU của chính máy đang phục vụ khách.
3. **Chủ dự án tự chạy lệnh:** (−) dễ quên bước, không có smoke test và rollback tự động.

## Quyết định

- **Docker Compose** trên một VPS; PostgreSQL, Redis, API, worker, Nginx là các container. PostgreSQL và Redis không mở cổng ra ngoài.
- **Một image** `apps/api/Dockerfile` (Node 22, Debian slim) cho API (`node dist/server.js`), worker (`node dist/worker.js`) và migration (`node_modules/.bin/prisma migrate deploy`). Chạy bằng user `node`, file trong image thuộc root. `prisma` chuyển sang `dependencies` vì migration chạy ở production. Mỗi lần deploy chỉ kéo lại lớp `dist` (khoảng 1 MB); lớp `node_modules` chỉ đổi khi dependency đổi.
- **Nginx nằm trong Compose của Stride**, trả file web và chuyển `/api/` sang API. Cấu hình viết thành một khối `server` riêng cho tên miền của Stride, phần TLS và IP thật của Cloudflare tách riêng, để chuyển sang một Nginx chung khi có dự án thứ hai.
- Traffic luôn đi qua **Cloudflare** (bật proxy). Chặng Cloudflare → Nginx dùng **Origin CA**, chế độ Full (strict). Nginx chỉ nhận kết nối từ dải IP của Cloudflare và lấy IP khách từ `CF-Connecting-IP`.
- **GitHub Actions** build image, đẩy lên **GHCR** (tag là SHA commit), SSH vào VPS bằng key deploy riêng, chạy migration rồi `docker compose up -d`, smoke test qua tên miền; hỏng thì chạy lại image trước.
- Email thật qua **Resend**; backup `pg_dump` hằng ngày, bản sao ngoài VPS ở **Cloudflare R2**.
- **VNPay giữ sandbox**, trang có nhãn bản demo (ADR-0013). Khoá thật chỉ cần đổi biến môi trường khi có hợp đồng merchant.
- Secret nằm ở `/opt/stride/.env` (quyền 600) trên VPS và trong GitHub Secrets, không vào repo.

## Hệ quả

- (+) Dựng lại được toàn bộ từ repo, runbook và file `.env`; môi trường chạy giống môi trường dev và CI (cùng image chạy trong job `image`).
- (+) IP thật của VPS được Cloudflare che; không cần gia hạn chứng chỉ.
- (−) Một máy, một PostgreSQL: VPS hỏng thì trang ngừng cho tới khi dựng lại từ backup.
- (−) Image lớn vì có Prisma CLI.
- (−) VPS loại burstable: chạy vượt mức CPU cơ sở lâu thì bị bóp CPU, nên số đo ở M7 phải kèm lượng CPU credit còn lại.
- **Xem lại khi:** có dự án thứ hai trên cùng VPS (chuyển sang Nginx chung); image làm deploy chậm thấy rõ (tách image migrate); cần chạy nhiều máy hoặc không được ngừng khi một máy hỏng (bỏ Compose một máy).
