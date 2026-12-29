# 06. Bảo mật

| Trạng thái | Cập nhật   | Bài học       |
| ---------- | ---------- | ------------- |
| Đã duyệt   | 2026-12-22 | G8.01 → G8.06 |

## 1. Tài sản cần bảo vệ

| Tài sản                                                   | Vì sao quan trọng                                                                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Tài khoản khách (email, mật khẩu, địa chỉ, số điện thoại) | Dữ liệu cá nhân. Lộ ra là mất uy tín và vi phạm Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 |
| Tài khoản `ADMIN`                                         | Sửa giá, tồn kho, huỷ đơn của mọi khách                                                  |
| Tồn kho và giá                                            | Bị sửa trái phép thì bán lỗ hoặc bán quá số hàng                                         |
| Đơn hàng                                                  | Lộ địa chỉ, lịch sử mua của khách                                                        |

## 2. Mô hình đe doạ (STRIDE)

Phạm vi: trình duyệt ↔ API ↔ PostgreSQL ([03. Kiến trúc](03-architecture.md#2-mức-2-container)). Ranh giới tin cậy: **mọi thứ đến từ trình duyệt đều không đáng tin**, kể cả giá, tổng tiền, vai trò.

| Loại                                      | Đe doạ cụ thể                                   | Biện pháp                                                                                                      | Trạng thái |
| ----------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------- |
| **S**poofing (giả danh)                   | Dò mật khẩu (brute force, credential stuffing)  | Rate limit đăng nhập (NFR-05); cùng một thông báo lỗi (FR-AUTH-03)                                             | M2         |
|                                           | Đánh cắp refresh token                          | Cookie `httpOnly`, `Secure`, `SameSite=Strict`; xoay vòng và phát hiện dùng lại (FR-AUTH-04)                   | M2         |
| **T**ampering (sửa dữ liệu)               | Client gửi giá thấp hơn                         | Server **không nhận giá từ client**; chỉ nhận `expectedTotal` để so sánh (BR-06)                               | M3         |
|                                           | Đổi `skuId` hoặc số lượng âm                    | Zod: số nguyên 1–5; `CHECK` ở database                                                                         | M3         |
| **R**epudiation (chối bỏ)                 | Nhân viên huỷ đơn rồi chối                      | `order_status_history` lưu ai đổi, lúc nào, lý do; chỉ thêm, không sửa (FR-ORD-11)                             | M4         |
| **I**nformation disclosure (lộ thông tin) | Xem đơn của người khác bằng cách đoán mã (IDOR) | Mã đơn ngẫu nhiên; mọi truy vấn lọc theo `user_id`; trả 404 (FR-ORD-09)                                        | M3         |
|                                           | Lộ tồn kho chính xác cho đối thủ                | Chỉ trả trạng thái kho (FR-CAT-08)                                                                             | M1         |
|                                           | Lộ stack trace, câu SQL                         | `errorHandler` chỉ trả `INTERNAL_ERROR` kèm `requestId`                                                        | M1         |
|                                           | Dò xem email đã đăng ký chưa                    | Chấp nhận rủi ro ở bản 1: đăng ký trả `EMAIL_TAKEN` để dễ dùng. Xem lại nếu bị lạm dụng                        | Chấp nhận  |
| **D**enial of service (từ chối dịch vụ)   | Spam API danh sách với `limit` lớn              | `limit ≤ 48`; giới hạn độ dài `q`; rate limit chung theo IP                                                    | M2         |
|                                           | Body JSON khổng lồ                              | `express.json({ limit: '100kb' })`                                                                             | M1         |
| **E**levation of privilege (leo quyền)    | Gửi `"role": "ADMIN"` khi đăng ký               | Zod `strict()`, bỏ trường lạ; role luôn là `CUSTOMER` (FR-AUTH-07)                                             | M2         |
|                                           | Gọi API `/admin` bằng tài khoản khách           | `requireStaff` ở **router `/admin`**; quyền từng route khai bằng `requirePermission`, test bắt route chưa khai | M4         |

## 3. Xác thực

Chi tiết lý do: [ADR-0007](adr/0007-xac-thuc-jwt-refresh-token.md).

| Thành phần         | Quyết định                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mật khẩu           | argon2id (`@node-rs/argon2`), tham số theo khuyến nghị OWASP (m = 19 MiB, t = 2, p = 1); 8–72 ký tự; chặn 1.000 mật khẩu phổ biến nhất                                                                                                                                                                                                                      |
| Access token       | JWT HS256, hạn 15 phút, chứa `sub` (userId), `role`; **chỉ giữ trong bộ nhớ** ở web (không dùng `localStorage`)                                                                                                                                                                                                                                             |
| Refresh token      | Chuỗi ngẫu nhiên 256 bit; DB lưu SHA-256; cookie `stride_rt`, `httpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`, hạn 7 ngày; phiên tối đa 30 ngày từ lúc đăng nhập. Request có hai cookie cùng tên thì bỏ cả hai                                                                                                                                       |
| Xoay vòng          | Mỗi lần refresh: thu hồi token cũ, cấp token mới cùng `family_id`. Token đã thu hồi mà bị dùng lại → thu hồi cả family, trả `TOKEN_REUSED`. Ngoại lệ: token vừa được thay trong 20 giây mà family còn token sống thì cấp token mới, để hai tab cùng làm mới không bị đăng xuất; đổi lại kẻ lấy được token cũ có 20 giây đó                                  |
| CSRF               | API chỉ đọc access token từ header (cookie không tự gửi được header) → miễn nhiễm CSRF. Endpoint dùng cookie (`/auth/refresh`, `/auth/logout`) được bảo vệ bằng `SameSite=Strict` và kiểm tra header `Origin`                                                                                                                                               |
| Giới hạn đăng nhập | Đếm trên Redis (ADR-0021), cửa sổ cố định, đếm **trước** khi băm, lần đúng cũng tính. Khoá email + IP: 5 lần / 15 phút → 429 `TOO_MANY_REQUESTS` kèm `Retry-After` (NFR-05). Khoá email, mọi IP: 100 lần / giờ. Khoá IP, mọi email: 100 lần / 15 phút. Đăng nhập đúng hay đặt lại mật khẩu xong thì xoá hai khoá đầu (theo IP đang dùng), không xoá trần IP |
| Giới hạn khác      | Đăng ký 20 lần / giờ mỗi IP; tra mã giảm giá 30 lần / 15 phút mỗi khách (đếm trước khi tra, mã đúng thì trả lại lượt, nên chỉ lần sai bị tính); đổi mật khẩu, quên mật khẩu, gửi lại link xác minh 5 lần / 15 phút                                                                                                                                                                                                                 |
| Giới hạn chung     | `RATE_LIMIT_PER_MINUTE` request mỗi phút cho mỗi IP trên `/api/v1`, đếm trên Redis nên nhiều bản API dùng chung; Redis hỏng thì đếm trong bộ nhớ. IPv6 gộp theo /64. `/healthz`, `/readyz` và IPN của VNPay không bị giới hạn                                                                                                                               |
| IP client          | Lấy từ `req.ip`. Đứng sau reverse proxy thì đặt `TRUST_PROXY` bằng số proxy, để Express đọc `X-Forwarded-For`; đặt sai thì mọi người dùng chung một IP (bị chặn chung) hoặc client tự khai IP                                                                                                                                                               |

- Nhân viên bật được xác thực hai lớp (FR-AUTH-16). Khoá TOTP mã hoá bằng `TOTP_ENCRYPTION_KEY`, khoá này không nằm trong database nên lộ bản sao lưu không đủ sinh mã. Chưa bắt buộc.

## 4. Phân quyền

- **RBAC**: khách `CUSTOMER`; nhân viên `WAREHOUSE`, `SALES`, `ADMIN`, bảng quyền duy nhất ở `shared/models/role.ts` (SRS mục 4.5).
- **Kiểm tra sở hữu** trong service: `where: { code, userId }`, không phải "tìm theo code rồi so `userId` trong controller". Như vậy không thể quên kiểm tra ở một nhánh nào đó.
- Vai trò đọc lại từ database ở mỗi request `/admin`; khoá tài khoản thì xem [ADR-0022](adr/0022-phan-quyen-theo-vai-tro.md).
- Web ẩn menu `/admin` với khách chỉ để **trải nghiệm** dễ chịu hơn. Quyền thật luôn được kiểm tra ở API.

## 5. Đối chiếu OWASP Top 10 (2021)

| #   | Rủi ro                                   | Ở Stride                       | Biện pháp chính                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ---------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01 | Broken Access Control                    | IDOR đơn hàng, `/admin`        | Mục 4; test "khách A xem đơn khách B → 404"                                                                                                                                                                                                                                                                                                                                      |
| A02 | Cryptographic Failures                   | Mật khẩu, token                | argon2id; HTTPS bắt buộc từ staging (HSTS)                                                                                                                                                                                                                                                                                                                                       |
| A03 | Injection                                | Tìm kiếm, bộ lọc               | Prisma tham số hoá; SQL thô chỉ dùng `$queryRaw` dạng tagged template và `Prisma.sql`. oxlint `no-restricted-properties` **cấm** `$queryRawUnsafe`, `$executeRawUnsafe`, `Prisma.raw`; chỉ miễn `prisma/seed/upsert.ts` và `tests/support/database.ts` (tên bảng lấy từ code, không từ người dùng). `ORDER BY` chọn từ bảng cố định theo enum. Test: `sql-injection.int.test.ts` |
| A04 | Insecure Design                          | Giá từ client, bán quá tồn kho | BR-06; ADR-0005                                                                                                                                                                                                                                                                                                                                                                  |
| A05 | Security Misconfiguration                | Header, CORS, thông báo lỗi    | `helmet`; cùng origin nên không bật CORS; `NODE_ENV=production` tắt lỗi chi tiết. Từ M6: Nginx đặt CSP cho trang web, chỉ nhận kết nối từ dải IP của Cloudflare, cắt kết nối tới tên miền lạ hoặc gọi thẳng bằng IP (ADR-0014)                                                                                                                                                   |
| A06 | Vulnerable Components                    | Thư viện npm                   | `pnpm audit` trên CI (chặn mức high); Dependabot; khoá phiên bản bằng `pnpm-lock.yaml`. Từ M6: Trivy quét hai image ở mỗi PR và trước khi đẩy lên GHCR, chặn lỗ hổng HIGH, CRITICAL đã có bản vá; image chạy không chứa npm, corepack, yarn                                                                                                                                      |
| A07 | Identification & Authentication Failures | Đăng nhập                      | Mục 3; rate limit                                                                                                                                                                                                                                                                                                                                                                |
| A08 | Software & Data Integrity Failures       | Pipeline CI                    | GitHub Actions pin theo SHA; `pnpm install --frozen-lockfile`; gitleaks và Trivy ghim phiên bản, kiểm SHA256. Từ M6: VPS chỉ chạy image có tag là SHA của commit trên `main`; key deploy là forced command, chỉ gửi được SHA                                                                                                                                                     |
| A09 | Logging & Monitoring Failures            | Không biết bị tấn công         | Log `warn` cho đăng nhập thất bại, `TOKEN_REUSED`, quá giới hạn; cảnh báo khi 5xx tăng ([08](08-operations.md#cảnh-báo)). Log request **không** có header, query string hay IP, nên không chứa token, email của khách                                                                                                                                                            |
| A10 | SSRF                                     | URL ảnh do admin nhập          | Server không tải URL ảnh; chỉ lưu và trả về. Kiểm tra URL phải là `https://`                                                                                                                                                                                                                                                                                                     |

## 6. Secret và cấu hình

- Mỗi container chỉ nhận biến môi trường nó đọc (`compose.prod.yaml`): API và worker không có mật khẩu admin của Grafana.
- Secret (`JWT_SECRET`, `DATABASE_URL`) chỉ nằm trong biến môi trường. `.env` có trong `.gitignore`; `.env.example` chỉ chứa giá trị cho máy dev.
- `config.ts` từ chối khởi động nếu `JWT_SECRET` ngắn hơn 32 byte, hoặc vẫn là giá trị mẫu khi `NODE_ENV=production`. Ở production còn đòi `WEB_ORIGIN` là `https://`, và worker có sao lưu thì phải khai bucket ngoài máy.
- CI bật GitHub secret scanning và push protection.
- Job `secrets` của CI chạy gitleaks trên **toàn bộ lịch sử git** ở mỗi PR và mỗi lần đẩy lên `main` (NFR-10); chạy tay bằng `gitleaks git --redact .`. Luật mặc định của gitleaks cộng allowlist trong `.gitleaks.toml`. Allowlist ghi đúng **giá trị** mẫu (mật khẩu của tài khoản test, `Idempotency-Key` mẫu), không bỏ qua cả file, để secret thật lỡ dán vào file test vẫn bị bắt. Lần quét đầu (INF-18, 109 commit) chỉ thấy hai giá trị mẫu đó.
- gitleaks báo một secret thật: coi như đã lộ, vì repo công khai. **Xoay khoá trước** (tạo khoá mới ở nơi cấp, thu hồi khoá cũ), rồi mới gỡ khỏi code. Viết lại lịch sử git không thu hồi được bản đã có người clone.
- Xoay vòng `JWT_SECRET` (INF-21): access token ghi `kid` (8 ký tự đầu SHA-256 của khoá, không lộ khoá). Trong lúc xoay, `JWT_SECRET` là khoá mới để ký, `JWT_SECRET_PREVIOUS` là khoá cũ chỉ để kiểm, nên khách đang đăng nhập không bị đăng xuất; `kid` lạ bị từ chối. Refresh token là chuỗi ngẫu nhiên lưu dạng băm, không phụ thuộc khoá này. Các bước ở [08](08-operations.md#đổi-jwt_secret).
- Trên VPS, secret nằm ở `/opt/stride/.env` quyền 600, private key của chứng chỉ Origin ở `/opt/stride/certs/origin.key` quyền 600; không cái nào rời VPS. Secret để deploy (`DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS`) nằm trong environment `production` của GitHub, chỉ job `deploy` đọc được. Key deploy trên VPS có `restrict` và `command="/opt/stride/deploy.sh"`: lộ key thì kẻ gian chỉ deploy lại được một commit đã có trên `main`, không mở shell, không chuyển tiếp cổng ([08](08-operations.md#cài-deploy-tự-động)).

## 7. Checklist cho mỗi PR

- [ ] Endpoint mới có Zod schema cho mọi đầu vào, và dùng `.strict()`
- [ ] Endpoint mới đã chọn đúng mức 🔓 / 🔑 / 🛡️; có test cho trường hợp không đủ quyền
- [ ] Truy vấn dữ liệu của người dùng có lọc theo `userId`
- [ ] Không log dữ liệu nhạy cảm
- [ ] Không có secret trong diff

## Xoá dữ liệu cá nhân theo yêu cầu

Nghị định 356/2025/NĐ-CP, Điều 5 khoản 4: nhận yêu cầu xoá thì phản hồi trong 02 ngày làm việc và thực hiện trong 20 ngày (cần bên thứ ba xoá thì 30 ngày); gia hạn tối đa một lần, không quá 20 ngày. Nghị định này thay Nghị định 13/2023/NĐ-CP.

Stride cho khách tự xoá ngay ở trang tài khoản (FR-AUTH-15).

| Dữ liệu                                                   | Khi xoá tài khoản                                      |
| --------------------------------------------------------- | ------------------------------------------------------ |
| Email, họ tên, điện thoại, mật khẩu                       | Thay bằng giá trị vô danh, khoá tài khoản              |
| Địa chỉ, giỏ, yêu thích, báo hàng, phiên, link email      | Xoá                                                    |
| Số tài khoản ngân hàng ở yêu cầu trả đã đóng              | Xoá                                                    |
| Đơn (kèm người nhận, địa chỉ giao), thanh toán, hoàn tiền | Giữ để đối chiếu tiền                                  |
| Đánh giá đã viết                                          | Giữ, tên tác giả thành vô danh                         |
| Nhật ký quản trị từng ghi email (khoá, đổi vai trò)       | Giữ: tài khoản database của app không sửa được nhật ký |

Bản sao lưu cũ còn dữ liệu cho tới khi bị xoay vòng. Đây là cách hiểu của dự án, chưa được người làm luật xem lại.
