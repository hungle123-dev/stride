# 08. Vận hành

| Trạng thái | Cập nhật | Bài học |
|---|---|---|
| Đã duyệt | 2026-12-30 | G6.01 → G6.06, G7.01 → G7.05 |

Cách chạy, theo dõi, sao lưu, triển khai và xử lý sự cố.

## 1. Môi trường

| Môi trường | Ở đâu | Database | Dùng để |
|---|---|---|---|
| `local` | Máy dev | PostgreSQL trong Docker Compose | Phát triển |
| `test` | Máy dev và CI | Testcontainers (mỗi lần chạy một container) | Integration test (`pnpm --filter api test:int`) |
| `e2e` | Máy dev và CI | Testcontainers, migrate và seed mỗi lần chạy; Redis và Mailpit cũng chạy bằng Testcontainers | E2E (`pnpm e2e`): API :3100, worker, web bản build :4173 |
| `production` | VPS có sẵn, sau Cloudflare và Nginx (ADR-0014) | PostgreSQL trong Docker trên VPS | Bản demo công khai (VNPay sandbox, email thật), E2E chỉ đọc, đo tải, diễn tập sự cố |

Cùng một image Docker chạy ở mọi môi trường; khác nhau **chỉ ở biến môi trường** (12-Factor, bài G6.03).

## 2. Biến môi trường

| Biến | Bắt buộc | Ví dụ (dev) | Ghi chú |
|---|---|---|---|
| `NODE_ENV` | | `development` | `production` tắt lỗi chi tiết |
| `PORT` | | `3000` | |
| `DATABASE_URL` | ✅ | `postgresql://stride:stride@localhost:55432/stride` | Cổng 55432 để không đụng PostgreSQL cài sẵn trên máy |
| `API_INSTANCES` | | `1` | Số container API, Nginx chia theo `least_conn` (số đo ở [11](11-nhat-ky-hieu-nang.md)). Redis hỏng thì mỗi bản giữ `giới hạn / số bản` lượt băm mật khẩu và mua ở đợt mở bán |
| `DATABASE_POOL_SIZE` | | `10` | Số kết nối tối đa của một tiến trình API. Transaction chờ kết nối tối đa 10 giây, chạy tối đa 15 giây (`transaction.repository.ts`) |
| `JWT_SECRET` | ✅ | (chuỗi ngẫu nhiên ≥ 32 byte) | Sinh bằng `openssl rand -base64 48` |
| `JWT_SECRET_PREVIOUS` | | (trống) | Khoá cũ, chỉ đặt trong lúc đổi khoá ([runbook](#đổi-jwt_secret)); không được trùng `JWT_SECRET` |
| `TOTP_ENCRYPTION_KEY` | production | (trống) | 32 byte base64 (`openssl rand -base64 32`), mã hoá khoá TOTP. **Mất khoá thì nhân viên đã bật không đăng nhập được**: chép một bản ra ngoài VPS |
| `STAFF_TWO_FACTOR_REQUIRED` | | tắt; `compose.prod.yaml` đặt `true` | Nhân viên phải bật xác thực hai lớp mới vào được `/admin` (FR-AUTH-17). Cần `TOTP_ENCRYPTION_KEY`. Sự cố thì đặt `false` trong `.env` trên VPS rồi chạy `docker compose up -d` |
| `ACCESS_TOKEN_TTL` | | `15m` | |
| `REFRESH_TOKEN_TTL` | | `7d` | |
| `SHIPPING_FEE_STANDARD` | | `0` | BR-07 |
| `SHIPPING_FEE_EXPRESS` | | `40000` | BR-07, BR-23 |
| `LOG_LEVEL` | | `debug` | `info` ở staging |
| `WEB_ORIGIN` | | `http://localhost:5173` | Kiểm tra header `Origin` ở `/auth/*`. Trên VPS là `https://stride.huzgle.me`; sai thì đăng nhập, làm mới token bị 403 |
| `TRUST_PROXY` | | `0` | Số reverse proxy đứng trước API; đặt khi triển khai sau proxy ([06](06-security.md#3-xác-thực)). Trên VPS là `1`: Nginx ghi đè `X-Forwarded-For` bằng IP khách lấy từ Cloudflare |
| `RATE_LIMIT_PER_MINUTE` | | `300` | Giới hạn chung mỗi IP trên `/api/v1` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME` | | (trống), `stride-api` | Nơi nhận trace ([Trace](#trace-adr-0025)); trống thì không trace. Trên VPS `compose.prod.yaml` đặt sẵn |
| `METRICS_PORT`, `WORKER_METRICS_PORT` | | `9464`, `9465` | Cổng `/metrics` của API và worker (NFR-13), tách khỏi cổng `PORT` |
| `METRICS_HOST` | | `127.0.0.1` | Địa chỉ nghe của cổng metrics. Trên VPS là `0.0.0.0` trong container (compose.prod.yaml đặt sẵn), để Prometheus hỏi được qua mạng của Compose; cổng không publish ra máy |
| `REDIS_URL` | | `redis://localhost:56379` | Hàng đợi của worker (ADR-0011), bộ đếm giới hạn của API (ADR-0021); `rediss://` khi Redis có TLS. Cổng 56379 để không đụng Redis cài sẵn |
| `CACHE_URL` | | (trống) | Redis thứ hai cho cache danh mục (ADR-0023); trống thì không cache |
| `SMTP_URL` | | `smtp://localhost:1025` | Chỉ worker dùng. Ở máy dev là Mailpit |
| `MAIL_FROM` | | `Stride <no-reply@stride.local>` | Người gửi của mọi email |
| `VNPAY_TMN_CODE` | ✅ ở production | giá trị mẫu, bị từ chối ở production | Mã website VNPay, 8 ký tự; lấy khi đăng ký sandbox ([ADR-0013](adr/0013-vnpay-sandbox.md)) |
| `VNPAY_HASH_SECRET` | ✅ ở production | giá trị mẫu, bị từ chối ở production | Khoá ký HMAC-SHA512 VNPay cấp cùng mã website; chỉ đặt trong `.env`, không commit |
| `VNPAY_PAYMENT_URL` | | `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` | Trang thanh toán; `paymentUrl` trỏ tới đây |
| `VNPAY_API_URL` | | `https://sandbox.vnpayment.vn/merchant_webapi/api/transaction` | API tra cứu giao dịch (`querydr`) cho đối soát (FR-PAY-06) |
| `PAYMENT_TTL` | | `15m` | Hạn thanh toán đơn online, tính từ lúc đặt (BR-14) |
| `PAYMENT_LOOKUP_GRACE` | | `15m` | Đơn quá hạn mà không hỏi được VNPay thì giữ thêm chừng này rồi mới huỷ (FR-PAY-07). VPS đặt `0s` tới khi VNPay mở IP: chưa gọi được thì giữ thêm chỉ phí hàng |
| `R2_ACCOUNT_ID`, `R2_BUCKET_IMAGES`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | | (trống: tắt) | Bucket ảnh sản phẩm trên Cloudflare R2 và khoá đọc, ghi riêng cho bucket đó. Bucket cần CORS cho phép `PUT` từ địa chỉ của cửa hàng (ADR-0020) |
| `R2_BUCKET_BACKUPS`, `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY` | | (trống: tắt) | Bucket **riêng tư** chứa bản sao lưu và khoá đọc, ghi riêng cho bucket đó; dùng chung `R2_ACCOUNT_ID` (INF-30) |
| `IMAGE_PUBLIC_URL` | | (trống: tắt) | Tên miền công khai (`https://…`) của bucket ảnh |
| `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_PASSWORD` | | xem `.env.example` | Chỉ seed đọc. Ở production chỉ có admin: `SEED_ADMIN_EMAIL` và `SEED_ADMIN_PASSWORD` (luật như đăng ký: 8–72 ký tự, không phải mật khẩu phổ biến) truyền lúc chạy, hoặc ghi tạm vào `.env` rồi xoá ngay sau khi seed ([Dựng VPS từ đầu](#dựng-vps-từ-đầu)) |
| `RESEND_API_KEY`, `GRAFANA_ALERT_EMAIL` | ✅ ở production | | Chỉ Grafana đọc, để gửi cảnh báo ([Cảnh báo](#cảnh-báo)): key Resend như trong `SMTP_URL`, email nhận. Thiếu thì Compose dừng ngay |
| `STRIDE_TAG`, `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `GRAFANA_ADMIN_PASSWORD` | ✅ ở production | | Chỉ `compose.prod.yaml` đọc: tag image trên GHCR (SHA của commit, `deploy.sh` ghi), mật khẩu của vai chủ database và của vai `stride_app` ([Quyền trong database](#quyền-trong-database)), mật khẩu admin của Grafana. Compose ghép `DATABASE_URL`, `REDIS_URL` từ đó; mẫu ở `infra/deploy/env.example` |

`apps/api/src/config.ts` kiểm tra toàn bộ biến khi khởi động. Thiếu biến hoặc sai định dạng thì in rõ biến nào và **thoát ngay** (fail-fast). Ở production còn đòi: `WEB_ORIGIN` là `https://`; tiến trình có `BACKUP_DIR` (worker) phải có đủ bốn biến của bucket sao lưu.

Trên VPS, mỗi container chỉ nhận biến nó đọc: `compose.prod.yaml` liệt kê tên biến cho từng service, giá trị lấy từ `.env`. **Thêm biến mới vào `config.ts` thì thêm vào đó nữa**, không thì container không thấy (có test kiểm).

## 3. Chạy trên máy

```sh
pnpm install
cp .env.example .env
pnpm infra:up        # PostgreSQL, Redis, Mailpit (Docker), đợi healthcheck
pnpm db:migrate      # tạo bảng
pnpm db:seed         # dữ liệu mẫu
pnpm dev             # API :3000 + worker + web :5173
```

API và worker chạy bằng `node --watch --import tsx`, không dùng `tsx watch`. Lý do: `tsx watch` đọc stdin để chạy lại khi bấm Enter, và process con của nó dùng chung stdin đó. Trên Windows, khi `pnpm --parallel` đưa stdin vào dưới dạng pipe, một lệnh đọc đồng bộ đang chờ sẽ chặn mọi thao tác khác trên pipe đó, nên process con kẹt ngay lúc khởi động: không log, không mở cổng 3000 (issue #20). Chế độ watch của Node không đọc stdin, và vẫn khởi động lại khi sửa bất kỳ file `.ts` nào đã được import.

| Dịch vụ | Cổng trên máy | Dùng để |
|---|---|---|
| PostgreSQL | `55432` | Database |
| Redis | `56379` | Hàng đợi của worker (ADR-0011), bộ đếm giới hạn của API (ADR-0021) |
| Mailpit | `1025` (SMTP), `8025` (giao diện web) | Hộp thư giả: mọi email worker gửi đều nằm ở http://localhost:8025, không ra ngoài |

Worker là tiến trình riêng (`apps/api/src/worker.ts`): chạy job nền, chỉ mở cổng metrics. Mỗi giây chuyển outbox sang hàng đợi, mỗi phút xếp email báo có hàng (FR-NTF-05), mỗi phút huỷ đơn online quá hạn thanh toán (BR-14) và tra cứu ở VNPay (`querydr`) các giao dịch chờ quá 5 phút hay mới hết hạn (FR-PAY-06), mỗi giờ dọn outbox, refresh token hết hạn (INF-34) và đối soát ngày hôm trước nếu chưa xong (FR-PAY-08). Danh sách đầy đủ là bảng `tasks` trong file đó. Log `warn` "payment reconciliation" có `rejected` hay `unreachable` khác 0 nghĩa là khoá VNPay sai hoặc VNPay không trả lời. Không chạy worker thì API vẫn chạy bình thường, chỉ là email chưa được gửi và đơn quá hạn chưa bị huỷ.

Email thông báo (FR-NTF-02, 03):

- Mỗi sự kiện là một job trong hàng đợi `notifications`, gửi 5 thư cùng lúc, tối đa 8 thư mỗi giây, qua kết nối SMTP giữ sẵn. Thư của cùng một đơn gửi nối nhau để tới đúng thứ tự (chỉ đúng khi có một worker; job lỗi chờ thử lại thì thư sau đi trước). Lần thử lại lệch ngẫu nhiên ±25%. Báo có hàng có ưu tiên thấp, đi sau mọi thư khác.
- Gửi lỗi thì thử lại sau 30 giây, rồi thời gian chờ gấp đôi mỗi lần (1, 2, 4 phút…); mỗi lần lỗi ghi log `warn` `email failed, will retry`.
- Sau 11 lần (khoảng 8,5 giờ), job nằm ở hàng lỗi (tập `failed` của BullMQ, giữ 30 ngày) và log `error` `email failed, moved to dead-letter` kèm `eventId`, `type`, `orderId`. Email đó không tự gửi nữa.
- Log không ghi địa chỉ email của khách; tra bằng `orderId`.

Tắt hạ tầng: `pnpm infra:down` (dữ liệu vẫn còn trong volume). Xoá sạch dữ liệu: `docker compose down -v`.

### Metrics (NFR-13)

API và worker mỗi bên mở `/metrics` ở cổng riêng: API ở `9464`, worker ở `9465`, chỉ nghe trên `127.0.0.1`. Cổng 3000 của API không có `/metrics`, nên metrics không lộ ra cùng API công khai.

```sh
pnpm obs:up          # Prometheus :9090, Grafana :3001 (admin/admin), profile `obs` của compose.yaml
pnpm obs:down
```

Prometheus hỏi hai cổng trên qua `host.docker.internal` mỗi 15 giây và giữ dữ liệu 7 ngày.

Trên VPS (INF-29), Prometheus và Grafana chạy cùng `compose.prod.yaml`. API và worker nghe metrics trên `0.0.0.0` trong mạng của Compose (`METRICS_HOST`), không publish ra máy, và Nginx không chuyển `/metrics`; Prometheus hỏi `api:9464`, `worker:9465` (`infra/observability/prometheus.prod.yml`), giữ 30 ngày cho SLO 28 ngày, tối đa 2 GB. Grafana chỉ nghe trên `127.0.0.1:3001` của VPS, không cho đăng ký hay xem ẩn danh; xem qua SSH tunnel rồi mở http://localhost:3001, đăng nhập `admin` với `GRAFANA_ADMIN_PASSWORD` trong `.env`:

```sh
ssh -N -L 3001:127.0.0.1:3001 stride-vps
```

Grafana mở sẵn dashboard "Stride", lấy từ `infra/observability/grafana/dashboards/stride.json`. Muốn sửa dashboard thì sửa trên giao diện, xuất JSON rồi ghi đè file này: Grafana không cho lưu thẳng dashboard nạp từ file.

| Metric | Từ | Ý nghĩa |
|---|---|---|
| `http_request_duration_seconds` | API | Histogram theo `method`, `route`, `status`. `route` là mẫu (`/api/v1/orders/:code`); request không khớp route nào có `route="unmatched"`, để URL lạ không đẻ thêm chuỗi thời gian |
| `orders_placed_total` | API | Đơn tạo mới theo `payment_method`; gửi lại cùng `Idempotency-Key` không tính |
| `app_errors_total` | API | Phản hồi lỗi theo `code` (mục 3 của [05](05-api.md)), trong đó có `OUT_OF_STOCK` |
| `queue_jobs` | Worker | Số job của hàng đợi `notifications` theo `state` (`waiting`, `prioritized`, `active`, `delayed`, `failed`). Không đọc được Redis thì chỉ số này trống, các chỉ số khác vẫn có |
| `emails_dead_lettered_total` | Worker | Số email hết lượt gửi (FR-NTF-03), dùng cho cảnh báo |
| `catalog_cache_requests_total` | API | Request danh mục công khai theo `result` (`hit`, `miss`) |
| `payment_gateway_calls_total` | Worker | Lần tra cứu VNPay theo `result`: `ok` là trả lời được, `error` là không tới được, `misconfigured` là VNPay từ chối mã website hay chữ ký, `skipped` là bỏ qua vì đang ngắt mạch (5 lần hỏng liên tiếp thì nghỉ 5 phút) |
| `payment_mismatches` | Worker | Số dòng lệch của ngày đối soát gần nhất (FR-PAY-08) |
| `outbox_lag_seconds` | Worker | Sự kiện outbox chưa chuyển cũ nhất đã chờ bao lâu; bình thường dưới vài giây |
| `backup_age_seconds` | Worker | Tuổi của bản sao lưu mới nhất; chỉ có khi đặt `BACKUP_DIR`, chưa có bản nào thì không có số |
| `backup_offsite_age_seconds` | Worker | Tuổi của bản mới nhất chắc chắn đã ở R2, `+Inf` khi chưa đẩy được bản nào; chỉ có khi đã khai bucket sao lưu |
| `process_*`, `nodejs_*` | Cả hai | CPU, bộ nhớ, event loop lag của tiến trình (mặc định của `prom-client`) |

### SLO sơ bộ

Trên VPS: **99% request `GET /api/v1/products` xong dưới 500 ms, tính trong 28 ngày gần nhất.** Đây là trang khách mở nhiều nhất. 500 ms rộng hơn mục tiêu p95 300 ms của NFR-01 vì SLO tính cả lúc VPS chậm (CPU burstable hết credit, deploy). M7 đo tải xong thì chỉnh lại.

Tỉ lệ đạt, chạy trong Grafana (Explore) hoặc Prometheus; 500 ms trùng một bucket của histogram nên con số đúng, không phải nội suy. `increase` chịu được bộ đếm về 0 mỗi lần API khởi động lại:

```promql
sum(increase(http_request_duration_seconds_bucket{method="GET", route="/api/v1/products", status!~"5..", le="0.5"}[28d]))
/
sum(increase(http_request_duration_seconds_count{method="GET", route="/api/v1/products"}[28d]))
```

Phản hồi 5xx không tính là tốt, dù trả nhanh. Kết quả dưới `0.99` là đã tiêu hết ngân sách lỗi (1% request được chậm hay lỗi). Khi đó dừng tính năng mới, ưu tiên việc làm nhanh lại: xem p95 theo route trên dashboard, rồi theo cách làm hiệu năng ở [09](09-roadmap.md) mục 11. Prometheus giữ 30 ngày nên đủ cửa sổ 28 ngày; lần đầu đọc thì cửa sổ chỉ dài bằng số ngày đã chạy.

### E2E

```sh
pnpm --filter e2e exec playwright install chromium   # lần đầu
pnpm e2e                                             # build, dựng database, Redis, Mailpit, API, worker, web rồi chạy Playwright
pnpm e2e --headed -g "E2E-1"                         # tham số sau cùng chuyển cho Playwright
pnpm perf                                            # như pnpm e2e nhưng chạy Lighthouse; báo cáo ở e2e/perf-report
pnpm --filter web build && pnpm size                 # JS tải ngay của web so với ngân sách gzip
```

Không cần `pnpm infra:up` hay `.env`: `e2e/run.ts` tự chạy PostgreSQL, Redis và Mailpit riêng (Testcontainers) và truyền đủ biến môi trường, nên hạ tầng dev không bị đụng tới. Cổng 3100 (API), 3101, 3102 (metrics của API, worker) và 4173 (web) khác cổng dev, chạy được khi `pnpm dev` đang mở. Khoá VNPay của E2E là khoá riêng trong `e2e/support/config.ts`; trang thanh toán trỏ tới tên miền `.invalid`, nên E2E không bao giờ gọi sandbox thật. Hành trình lỗi thì xem trace: `pnpm --filter e2e exec playwright show-trace <đường dẫn trace.zip>`; trên CI, trace nằm trong artifact `playwright-report`.

### Image Docker

Hai image ([ADR-0014](adr/0014-deploy-vps-docker-compose.md)): `apps/api/Dockerfile` cho API, worker, migration và seed; `apps/web/Dockerfile` là Nginx chứa bản build của web. Mỗi commit code vào `main` qua CI, job `publish` của workflow `deploy.yml` đẩy cả hai lên GHCR với tag là SHA của commit: `ghcr.io/hungle123-dev/stride-api:<sha>`, `stride-web:<sha>`. Job `image` của CI build cả hai và chạy `bash infra/ci/image-smoke.sh`: dựng chính `compose.prod.yaml` (cổng, tên miền đổi bằng `infra/ci/compose.smoke.yaml`), chạy seed production, kiểm chuyển HTTPS, cache header, CSP, `/api/`, đăng nhập admin, việc chặn kết nối không qua Cloudflare và tắt êm. Script chạy được cả trên máy, kể cả Git Bash trên Windows. Sau đó `bash infra/ci/trivy-scan.sh` quét lỗ hổng của hai image (chỉ chạy trên Linux); job `publish` quét lại trước khi đẩy lên GHCR.

```sh
docker build -f apps/api/Dockerfile -t stride-api .                    # build từ gốc repo
docker run --env-file <file env> stride-api node_modules/.bin/prisma migrate deploy
docker run --env-file <file env> -p 3000:3000 stride-api               # API
docker run --env-file <file env> -e HEALTHCHECK_URL=http://127.0.0.1:9465/metrics stride-api node dist/worker.js
```

Nginx đọc `SERVER_NAME` (mặc định `stride.huzgle.me`), `API_UPSTREAM` (mặc định `api:3000`) và chứng chỉ ở `/etc/nginx/certs/origin.pem`, `origin.key`. `NGINX_ALLOW_NON_CLOUDFLARE=1` chỉ dùng khi không có Cloudflare đứng trước (CI, máy dev).

Image API đặt sẵn `NODE_ENV=production`, nên `JWT_SECRET`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` phải khác giá trị mẫu của `.env.example`. Image không đọc `.env`: biến môi trường truyền vào qua `--env-file` hoặc Compose. `HEALTHCHECK` của image gọi `/healthz`; worker không có HTTP nên đặt `HEALTHCHECK_URL` trỏ tới cổng metrics của nó. Tiến trình chạy bằng user `node`; `docker stop` gửi `SIGTERM` và cả hai tiến trình tắt êm ([mục 6](#6-tắt-êm-graceful-shutdown)).

### Trace (ADR-0025)

Trên VPS, mở Grafana qua SSH tunnel như trên, vào **Explore** → datasource **Tempo** → Search. Một trace đặt hàng gồm `POST /api/v1/orders`, các câu SQL, rồi `email ORDER_PLACED` của `stride-worker`. Từ một dòng log: lấy `trace_id` rồi dán vào ô TraceQL. Trace giữ 3 ngày.

Ở máy dev: `pnpm obs:up`, đặt `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` trong `.env`, chạy lại `pnpm dev`.

### Cảnh báo

Grafana trên VPS (INF-32) gửi email qua SMTP của Resend tới `GRAFANA_ALERT_EMAIL`, nhắc lại 4 giờ một lần nếu chưa hết. Quy tắc nằm ở `infra/observability/grafana/provisioning/alerting/stride.yml`, mỗi quy tắc có `runbook_url`:

| Cảnh báo | Khi nào | Runbook |
|---|---|---|
| SLO `GET /products` dưới 99% trong 1 giờ | Công thức như [SLO sơ bộ](#slo-sơ-bộ), cửa sổ 1 giờ, từ 50 request trở lên, kéo dài 5 phút | [SLO sơ bộ](#slo-sơ-bộ) |
| Hơn 5% request trả 5xx | Trong 15 phút, ít nhất 5 request lỗi, kéo dài 2 phút | [API trả lỗi 5xx](#api-trả-lỗi-5xx) |
| Email kẹt trong outbox | `outbox_lag_seconds` trên 5 phút, kéo dài 5 phút | [Hàng đợi email bị nghẽn](#hàng-đợi-email-bị-nghẽn) |
| API hay worker không trả `/metrics` | `up` = 0 hay không còn mục tiêu nào, quá 5 phút | [Deploy lỗi, cần rollback](#deploy-lỗi-cần-rollback) |
| Có job email thất bại mới | `emails_dead_lettered_total` tăng trong 15 phút | [Hàng đợi email bị nghẽn](#hàng-đợi-email-bị-nghẽn) |
| Database quá một ngày chưa được sao lưu | `backup_age_seconds` trên 26 giờ, hoặc không có số, kéo dài 30 phút | [Khôi phục từ backup](#khôi-phục-từ-backup) |
| Việc nền không chạy xong | Quá 3 nhịp cộng 5 phút từ lần chạy xong cuối, kéo dài 5 phút | [Việc nền không chạy](#việc-nền-không-chạy) |
| Ổ đĩa còn dưới 15% | `disk_free_ratio` dưới 0,15, kéo dài 30 phút | [Ổ đĩa sắp đầy](#ổ-đĩa-sắp-đầy) |
| Không hỏi được VNPay | Trong 2 giờ có từ 3 lần lỗi và không lần nào được, kéo dài 5 phút | [Không hỏi được VNPay](#không-hỏi-được-vnpay) |
| VNPay từ chối mã website hay chữ ký | Có một lần trong 1 giờ | [Không hỏi được VNPay](#không-hỏi-được-vnpay) |
| Đối soát ngày có lệch | `payment_mismatches` trên 0, kéo dài 5 phút | [Đối soát ngày có lệch](#đối-soát-ngày-có-lệch) |

Job `deploy` đỏ thì GitHub đã gửi email cho người kích hoạt workflow (cài đặt Notifications của tài khoản GitHub), không cần quy tắc riêng. Thử cảnh báo: `docker compose stop worker`, chờ khoảng 6 phút tới khi có email, rồi `docker compose start worker`; email "đã hết" tới sau vài phút. Trong lúc dừng, email đơn hàng chờ trong outbox và gửi bù khi worker chạy lại.

### Việc nền không chạy

Email cảnh báo ghi tên việc (`outbox-relay`, `order-expiry`, `payment-reconciliation`…). Xem lỗi: `docker logs stride-worker-1 --since 1h | grep failed`. Worker sống mà việc cứ lỗi thì thường do database hay Redis; kiểm `docker compose -f compose.prod.yaml ps`. Sửa xong không cần khởi động lại: việc tự chạy ở nhịp sau.

### Không hỏi được VNPay

Khách vẫn trả được và IPN vẫn ghi nhận; chỉ phần tự hỏi lại bị mất. Xem `docker logs stride-worker-1 --since 2h | grep "payment gateway"`:

- `payment gateway unreachable`: thử `curl -m 10 -sI https://sandbox.vnpayment.vn` trên VPS. Không tới được là VNPay chưa mở IP của VPS, hoặc họ đang hỏng. Tới khi VNPay mở IP, cảnh báo này sẽ kêu mỗi khi có đơn online; đó là tình trạng đã biết, tạm tắt bằng Silence trong Grafana.
- `payment gateway misconfigured` kèm `code`: `02` sai `VNPAY_TMN_CODE`, `97` sai `VNPAY_HASH_SECRET`, `03` sai định dạng. Đối chiếu với email VNPay cấp khoá, sửa `.env`, chạy lại `docker compose -f compose.prod.yaml up -d`.

Gọi được rồi thì xoá `PAYMENT_LOOKUP_GRACE=0s` khỏi `.env` trên VPS.

### Đối soát ngày có lệch

Mở `/admin/doi-soat`, mỗi dòng có link tới đơn. Hệ thống không tự sửa tiền. So đơn với trang quản trị merchant của VNPay:

- **Kết quả khác nhau:** VNPay đã thu mà Stride chưa ghi thì hoàn ở VNPay rồi báo khách; ngược lại thì giữ đơn, chưa giao.
- **Số tiền khác:** giữ đơn, tìm trong log theo `paymentId`.
- **VNPay đã hoàn mà Stride chưa ghi:** bấm "Ghi nhận đã hoàn" ở trang đơn.
- **Không có khoản thu, hoàn nhiều hơn thu:** lỗi của Stride, mở issue.

Cảnh báo tự hết khi ngày kế tiếp khớp.

### Ổ đĩa sắp đầy

Database, bản sao lưu, metrics, trace và image cùng nằm trên một ổ. Xem `df -h /` và `docker system df`. Dọn an toàn: `docker image prune -a` (image cũ, rollback thì kéo lại từ GHCR). Không xoá volume.

### Đọc log Nginx

Mỗi dòng: thời gian, method, đường dẫn, status, số byte, thời gian xử lý, mã request, status của API, thời gian API, và `HIT`, `MISS`, `EXPIRED` với đường dẫn danh mục (`HIT` là Nginx trả luôn, không tới API). Lấy mã request rồi tìm trong log API: `docker compose -f compose.prod.yaml logs api | grep <mã>` (tên container API đổi sau mỗi lần deploy). Nginx chờ API tối đa 30 giây rồi trả 504.

### Quyền trong database

| Vai | Ai dùng | Được làm |
|---|---|---|
| `stride` (chủ) | `migrate`, `backup`, `app-role`, `psql` của người vận hành | Mọi thứ |
| `stride_app` | API, worker | Đọc, thêm, sửa, xoá dữ liệu. Không đổi schema, không `TRUNCATE`, không sửa hay xoá `audit_logs` và `order_status_history` |

Vai `stride_app` do migration tạo, chưa đăng nhập được; service `app-role` đặt mật khẩu `APP_DB_PASSWORD` mỗi lần `up`. Đổi mật khẩu: sửa `.env` rồi `docker compose -f compose.prod.yaml up -d`. Bảng tạo bởi migration sau tự được cấp quyền. Khôi phục bản dump vào một máy PostgreSQL mới hoàn toàn thì tạo vai trước (`create role stride_app`), vì dump có câu `GRANT` cho nó mà không kèm vai; sau đó đặt lại `alter role stride set lock_timeout = '5s'`.

### Migration hết giờ chờ khoá

Vai `stride` có `lock_timeout` 5 giây: migration không lấy được khoá thì dừng, thay vì đứng chờ và bắt mọi request phía sau xếp hàng. Deploy đỏ, bản cũ vẫn chạy. Tìm phiên đang giữ khoá ([Database đầy kết nối](#database-đầy-kết-nối) có câu SQL xem phiên), rồi làm theo [Migration lỗi giữa chừng](#migration-lỗi-giữa-chừng).

### Email trên VPS

Worker gửi email qua SMTP của Resend: `SMTP_URL=smtps://resend:<API_KEY>@smtp.resend.com:465`, `MAIL_FROM` thuộc tên miền đã xác minh trên Resend (`stride.huzgle.me`). Khoá chỉ có quyền gửi ("Sending access") và chỉ cho tên miền này, nên lộ thì xoá, tạo khoá khác là xong. VPS không chạy Mailpit.

DNS trên Cloudflare cho tên miền gửi: DKIM (`resend._domainkey.stride`) và SPF, MX (`send.stride`) lấy giá trị từ trang Domains của Resend; DMARC là bản ghi TXT `_dmarc.stride` với `v=DMARC1; p=none`.

Thử gửi một email: ở trang thật, bấm "Quên mật khẩu?" với một tài khoản có hộp thư thật. Thư phải vào hộp thư đến, và `docker logs stride-worker-1` có dòng `email job done` với `type` là `EMAIL_LINK_REQUESTED`. Trong Gmail, "Hiện thư gốc" phải có `SPF: PASS`, `DKIM: PASS`, `DMARC: PASS`. Không có thì theo [Hàng đợi email bị nghẽn](#hàng-đợi-email-bị-nghẽn).

### Đo tải (NFR-01)

Kịch bản k6 ở `apps/api/perf/products-k6.js`: 20 người dùng đồng thời trong 30 giây, trộn các truy vấn `GET /products` có 0–3 bộ lọc, tìm kiếm, sắp xếp, trang sau. Ngưỡng p95 ≤ 300 ms, p99 ≤ 800 ms, lỗi < 1%; không đạt thì k6 thoát mã khác 0.

```sh
SEED_SCALE=large pnpm db:seed                # 2.000 phối màu, 26.103 SKU
LOG_LEVEL=warn pnpm dev:api                  # bớt log mỗi request để không đo cả việc ghi log
docker run --rm -i -e API_URL=http://host.docker.internal:3000 grafana/k6 run - < apps/api/perf/products-k6.js
```

| Ngày | Mốc | Môi trường | p95 | p99 | Lỗi | Thông lượng |
|---|---|---|---|---|---|---|
| 2026-12-22 | M1 (sơ bộ) | Máy dev Windows, `tsx watch`, PostgreSQL 17 trong Docker | 95 ms | 118 ms | 0% | 316 request/s |

Số đo trên máy dev chỉ để phát hiện sớm truy vấn chậm; NFR-01 được chốt bằng lần đo với seed lớn trên VPS (runbook "Khung bảo trì để đo tải" ở mục 9).

### Chạy thử VNPay sandbox

Test và CI không gọi VNPay: chữ ký được tính lại bằng khoá mẫu, IPN do test tự gửi (ADR-0013). Muốn trả thử bằng trang VNPay thật thì:

1. Đăng ký tài khoản merchant sandbox ở `https://sandbox.vnpayment.vn/devreg/`. Email trả về có mã website (`vnp_TmnCode`) và khoá ký (`vnp_HashSecret`).
2. Đặt hai giá trị đó vào `.env` ở `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, rồi khởi động lại API. Không dán khoá vào issue, PR hay log.
3. Đặt một đơn với phương thức "Thanh toán online", mở `paymentUrl`, chọn ngân hàng NCB và nhập thẻ test VNPay công bố cho sandbox. Số thẻ, tên chủ thẻ, ngày phát hành, OTP lấy ở email đăng ký và trang tài liệu sandbox; trang của Stride không ghi các giá trị này (UI-02 bỏ phần của WEB-26).
4. Để VNPay gọi được IPN (`GET /api/v1/payments/vnpay/ipn`, có từ PAY-03) về máy dev, mở một tunnel HTTPS tới cổng 3000, ví dụ `cloudflared tunnel --url http://localhost:3000`, rồi khai `{URL tunnel}/api/v1/payments/vnpay/ipn` làm URL IPN trong trang quản trị merchant sandbox. Không có tunnel thì khách vẫn trả được, nhưng đơn chỉ chuyển "Đã thanh toán" khi job đối soát tra cứu lại, chừng 5–6 phút sau, và chỉ khi worker đang chạy.

`paymentUrl` sai chữ ký thì VNPay báo "Sai chữ ký" ngay trên trang thanh toán: kiểm lại `VNPAY_HASH_SECRET` có thừa khoảng trắng không.

## 4. Log

- pino, định dạng **JSON một dòng** ở mọi môi trường trừ `local` (ở `local` dùng `pino-pretty`).
- Mỗi dòng log của một request có `req` (`id`, `method`, `url` không kèm query string), `res.statusCode`, `responseTime`. Header, IP và query string không được ghi: ở đó có token, địa chỉ và email của khách.
- Mức log: `error` cho lỗi 5xx và lỗi không lường trước; `warn` cho đăng nhập thất bại, `TOKEN_REUSED`, quá giới hạn, `VERSION_CONFLICT`; `info` cho mỗi request; `debug` chỉ dùng ở dev.
- `redact`: `*.password`, `*.token`, `*.refreshToken`, `*.accessToken`. Body của request không được ghi. Test `log-redaction.int.test.ts` chạy cả luồng đăng ký → đăng xuất và kiểm tra log (TC-SEC-06). Nginx trên VPS cũng chỉ ghi method, đường dẫn, mã trạng thái, kích thước và thời gian.

## 5. Health check

| Endpoint | Trả 200 khi | Dùng cho |
|---|---|---|
| `GET /healthz` | Tiến trình đang chạy | Liveness: nền tảng khởi động lại nếu lỗi |
| `GET /readyz` | `SELECT 1` tới database thành công trong 1 giây; ngược lại trả 503 `SERVICE_UNAVAILABLE` | Readiness: chỉ đưa traffic vào khi sẵn sàng; giám sát từ ngoài |

Trong hai đường, chỉ `/readyz` mở ra ngoài, tại `https://stride.huzgle.me/readyz`. Nginx nhớ câu trả lời 10 giây (cả 200 lẫn 503), nên hỏi dồn không dội vào database; đổi lại sự cố hiện ra trễ tối đa 10 giây.

**Giám sát từ ngoài VPS.** Grafana nằm cùng máy, nên máy chết thì không ai báo. UptimeRobot (gói miễn phí) hỏi từ ngoài; cài một lần trên trang của họ: tạo monitor loại HTTP(s), địa chỉ `https://stride.huzgle.me/readyz`, 5 phút một lần, báo qua email của người trực. Thử một lần: đổi tạm địa chỉ của monitor sang `https://stride.huzgle.me/api/v1/khong-co` (trả 404) thì phải nhận thư báo hỏng; đổi lại thì nhận thư báo đã chạy.

## 6. Tắt êm (graceful shutdown)

Khi nhận `SIGTERM`: ngừng nhận kết nối mới → đợi request đang chạy (tối đa 25 giây), mọi câu trả lời từ lúc này kèm `Connection: close` và kết nối rảnh được đóng mỗi 100 ms (Nginx giữ kết nối, không đóng thì không bao giờ xong) → đóng Prisma → thoát mã 0. Nhờ vậy transaction đặt hàng không bị cắt ngang khi deploy.

Worker làm tương tự: ngừng nhận job mới → đợi job đang chạy (tối đa 25 giây) → đóng kết nối Redis → thoát mã 0. Job chưa lấy vẫn nằm trong Redis cho lần chạy sau.

`compose.prod.yaml` cho API, worker và Redis 30 giây (`stop_grace_period`) trước khi giết, cho PostgreSQL 60 giây, nên tiến trình luôn kịp tự thoát và ghi log.

## 7. Triển khai

Gộp vào `main` → CI xanh → workflow `deploy` build và quét hai image (API, web), đẩy lên GHCR với tag là SHA, rồi gọi `deploy.sh` trên VPS: chụp database, chạy `prisma migrate deploy`, thay container, chờ `/readyz`; hỏng thì quay về bản trước. Commit chỉ đổi `docs/` hoặc file `.md` thì không deploy. Cài đặt, rollback và khôi phục: [mục 9](#9-runbook).

## 8. Sao lưu

Ở `local` không cần. Ở `production`, service `backup` của `compose.prod.yaml` chạy `pg_dump` lúc 20:00 UTC (3 giờ sáng Việt Nam), giữ 7 bản trong volume `backups`. Container khởi động mà hôm nay chưa có bản nào thì chụp ngay; `pg_dump` lỗi thì một giờ sau thử lại. Ngày trong tên file tính theo UTC. Quá 26 giờ không có bản mới thì Grafana gửi cảnh báo. 
**Bản sao ngoài máy** (production bắt buộc khai): mỗi giờ worker kiểm bản mới nhất đã có trên R2 chưa, thiếu hoặc khác cỡ thì đẩy lên. Quá 26 giờ không đẩy được thì Grafana cảnh báo. Xem lần gần nhất: `docker compose exec prometheus wget -qO- 'http://127.0.0.1:9090/api/v1/query?query=backup_offsite_age_seconds'` (số cuối là tuổi tính bằng giây).

Thiết lập một lần trên Cloudflare: tạo bucket, **không** gắn tên miền công khai và không bật `r2.dev`; thêm luật vòng đời xoá object sau 30 ngày; tạo khoá "Object Read & Write" chỉ cho bucket đó.

## 9. Runbook

Runbook sự cố đi theo cùng một thứ tự: dấu hiệu, kiểm tra, xử lý. Dấu hiệu dựa vào dashboard "Stride" ([mục 3](#metrics-nfr-13)) và log. Câu SQL chạy bằng `docker exec -it stride-local-postgres-1 psql -U stride -d stride` ở máy dev, `docker compose exec postgres psql -U stride -d stride` trên VPS. Lệnh Redis chạy bằng `docker exec stride-local-redis-1 redis-cli` ở máy dev, `docker compose exec redis redis-cli` trên VPS. Xử lý xong thì ghi lại chuyện đã xảy ra để rút kinh nghiệm.

### Hỏng gì, khách thấy gì

| Hỏng | Khách thấy | Tự xử lý | Việc bị dồn lại | Ai báo |
|---|---|---|---|---|
| PostgreSQL | Mọi thứ cần dữ liệu trả 503 kèm `Retry-After` (danh mục còn trong cache thì vẫn xem được 30 giây) | Nối lại khi database lên | Không có gì được ghi | 5xx quá 5% |
| Redis (hàng đợi, đếm giới hạn) | Không thấy gì, đặt hàng được | Mỗi tiến trình đếm giới hạn trong bộ nhớ | Email chờ trong outbox | Email kẹt trong outbox |
| Redis cache | Trang danh mục chậm hơn | Đọc thẳng database | Không | Không có |
| Worker | Email tới trễ | Chạy lại là làm tiếp | Đơn quá hạn chưa huỷ (hàng vẫn bị giữ), chưa đối soát, chưa báo hàng về | Không trả `/metrics`, việc nền không chạy |
| API | Trang mở được nhưng báo lỗi khi tải dữ liệu (Nginx trả 502, 504) | Docker khởi động lại | IPN của VNPay không nhận được: VNPay gọi lại, đối soát hỏi bù | Không trả `/metrics` |
| VNPay | Không trả online được, COD vẫn đặt được | Ngắt mạch nghỉ 5 phút rồi thử lại; đơn quá hạn mà không hỏi được thì giữ thêm `PAYMENT_LOOKUP_GRACE` rồi huỷ | Tiền về muộn vào hàng chờ hoàn; đối soát ngày làm bù trong 3 ngày | Không hỏi được VNPay |
| SMTP (Resend) | Không nhận được email xác minh, đặt lại mật khẩu, đơn hàng | Thử 11 lần trong khoảng 8,5 giờ | Job thất bại nằm ở hàng lỗi | Job email thất bại |
| R2 | Ảnh tải lên từ trang quản trị không hiện, không tải ảnh mới được | Không | Bản sao lưu chưa lên được R2 | Không có cho ảnh |
| Tempo, Prometheus | Không thấy gì | Không | Mất trace, mất số đo lúc đó | Không có |
| Grafana | Không thấy gì | Không | **Không còn ai gửi cảnh báo** | Không có |
| Cả VPS | Trang không vào được | Không | Mọi thứ | UptimeRobot ([mục 5](#5-health-check)), khi đã cài |

### Nhân viên đổi điện thoại, hoặc mất điện thoại và mã dự phòng

Còn mã dự phòng thì đăng nhập bằng mã đó trước. Nhân viên không tự tắt được (FR-AUTH-17), nên phải đặt lại trên VPS. Gọi điện hoặc gặp trực tiếp để kiểm đúng người, không tin email hay tin nhắn: đây là cách kẻ lấy được mật khẩu hay dùng. Lệnh dưới xoá khoá và mã dự phòng của tài khoản đó; họ đăng nhập bằng mật khẩu, trang quản trị đưa tới phần cài lại:

```sql
UPDATE users SET totp_secret = NULL, totp_enabled_at = NULL, totp_last_step = NULL WHERE email = '<email>';
DELETE FROM recovery_codes WHERE user_id = (SELECT id FROM users WHERE email = '<email>');
```

Làm ngay khi người đó đang chờ: từ lúc chạy lệnh tới lúc cài lại, mật khẩu là lớp duy nhất.

### Khôi phục từ backup

**Dấu hiệu:** dữ liệu mất hoặc hỏng tới mức không sửa tay được; hoặc cảnh báo "quá một ngày chưa được sao lưu" (khi đó xem `docker compose logs backup`).

Trên VPS, trong `/opt/stride`. Mất VPS hoặc mất volume `backups` thì dựng lại máy trước, tải bản mới nhất từ bucket sao lưu (trang Cloudflare R2 → bucket → object → Download), chép lên máy rồi đưa vào volume: `docker compose cp stride-YYYY-MM-DD.dump backup:/backups/`.

1. Xem các bản đang có: `docker compose exec backup ls -l /backups`
2. **Thử vào database tạm trước**, không đụng dữ liệu thật:

   ```sh
   docker compose exec backup sh -c 'createdb restore_check && pg_restore --exit-on-error -d restore_check /backups/stride-YYYY-MM-DD.dump'
   docker compose exec backup sh -c 'psql -d restore_check -c "select count(*) as don, max(created_at) as don_moi_nhat from orders"'
   docker compose exec backup dropdb restore_check
   ```

3. Chỉ khi thật sự phải thay dữ liệu thật: khôi phục vào database mới rồi đổi tên, nên database hỏng vẫn còn để đối chiếu. Đơn đặt sau bản lưu không có trong bản mới, phải đối chiếu với `stride_cu`, email đã gửi và giao dịch VNPay.

   ```sh
   docker compose stop api worker
   docker compose exec backup sh -c 'createdb stride_moi && pg_restore --exit-on-error -d stride_moi /backups/stride-YYYY-MM-DD.dump'
   docker compose exec backup psql -d postgres -c 'alter database stride rename to stride_cu' -c 'alter database stride_moi rename to stride'
   docker compose up -d --wait
   ```

   Đối chiếu xong thì `docker compose exec backup dropdb stride_cu`.

Mỗi tháng làm bước 1 và 2 một lần: bản sao lưu chưa khôi phục thử thì chưa chắc dùng được.

### Dựng VPS từ đầu

VPS đang dùng: Ubuntu 24.04, 2 vCPU, 4 GB RAM, sau Cloudflare ([ADR-0014](adr/0014-deploy-vps-docker-compose.md)). Làm một lần; các lần deploy sau do workflow `deploy.yml` làm.

1. **Máy.** User `stride` chỉ thuộc nhóm `docker`, đăng nhập bằng key. Trong `sshd_config`: `PermitRootLogin no`, `PasswordAuthentication no`. `ufw` chỉ mở 22, 80 (để chuyển sang HTTPS), 443; tường lửa của nhà cung cấp cũng vậy. Bật `unattended-upgrades` để tự cài bản vá bảo mật. Swap 2 GB. Docker Engine kèm plugin Compose.
2. **DNS, chứng chỉ.** Bản ghi A `stride` trỏ về IP của VPS, bật proxy của Cloudflare; SSL/TLS là "Full (strict)". Chứng chỉ Origin CA của Cloudflare đặt ở `/opt/stride/certs/origin.pem` (quyền 644) và `origin.key` (quyền 600); private key không rời VPS.
3. **Script deploy và `.env`.** Trên VPS, user `stride`:

   ```sh
   cd /opt/stride
   curl -fsSLO https://raw.githubusercontent.com/hungle123-dev/stride/main/infra/deploy/deploy.sh && chmod 755 deploy.sh
   install -m 600 /dev/null .env
   curl -fsSL https://raw.githubusercontent.com/hungle123-dev/stride/main/infra/deploy/env.example >> .env
   nano .env   # điền theo chú thích trong file; để STRIDE_TAG trống, deploy.sh tự ghi
   echo 'export COMPOSE_FILE=/opt/stride/compose.prod.yaml' >> ~/.bashrc && . ~/.bashrc
   ```

   Package `stride-api`, `stride-web` trên GHCR để public (repo đã public), nên VPS kéo image không cần đăng nhập.
4. **Chạy** bằng chính script mà deploy tự động dùng ([Cài deploy tự động](#cài-deploy-tự-động)), với SHA đầy đủ của commit mới nhất trên `main` mà job `publish` đã xanh. Script lấy `compose.prod.yaml` và `infra/observability/` của commit đó, kéo image, chạy migration, kiểm qua tên miền:

   ```sh
   ./deploy.sh <sha>
   docker compose ps -a   # migrate: Exited (0); các service khác: Up, có health check thì healthy
   ```

5. **Dữ liệu ban đầu**, một lần lúc database còn trống. Mật khẩu gõ vào, không nằm trong lịch sử shell hay file nào:

   ```sh
   read -rs -p 'Mật khẩu admin (8–72 ký tự): ' SEED_ADMIN_PASSWORD && echo && export SEED_ADMIN_PASSWORD
   docker compose run --rm --no-deps -e SEED_ADMIN_EMAIL=<email admin> -e SEED_ADMIN_PASSWORD api node dist-seed/prisma/seed.js
   unset SEED_ADMIN_PASSWORD
   ```

6. **Kiểm tra.** Mở `https://stride.huzgle.me`, xem danh sách sản phẩm, đăng nhập admin. `docker compose exec api node -e "fetch('http://127.0.0.1:3000/readyz').then((r) => console.log(r.status))"` in `200`. `docker stats --no-stream` cho thấy RAM từng container.

Giới hạn RAM trong `compose.prod.yaml`: PostgreSQL 768 MB, API 512 MB, Prometheus 512 MB, worker 384 MB, migrate 256 MB, Grafana 256 MB, Redis 192 MB (dữ liệu tối đa 128 MB), Nginx 128 MB; tổng khoảng 3 GB, phần còn lại cho hệ điều hành. Số này là ước lượng ban đầu; M7 đo tải rồi chỉnh. Log Docker giữ tối đa 5 file × 10 MB mỗi container. Container tự chạy lại khi lỗi hay khi VPS khởi động lại (`restart: unless-stopped`). Không container nào ngoài Nginx mở cổng ra ngoài; Grafana chỉ nghe trên `127.0.0.1` của VPS.

### Cài deploy tự động

Mỗi commit vào `main` có workflow `CI` xanh, workflow `deploy.yml` chạy job `gate` (bỏ qua commit chỉ sửa `docs/`, `*.md`, hay đã có commit code mới hơn), rồi job `publish` (build, Trivy quét, đẩy lên GHCR với tag SHA) rồi job `deploy`: SSH vào VPS bằng key deploy, VPS chạy `/opt/stride/deploy.sh <sha>`:

1. Lấy `compose.prod.yaml` và `infra/observability/` đúng SHA (tarball của commit trên GitHub) vào `next/`, kéo image. Bước này lỗi thì bản đang chạy vẫn nguyên.
2. Ghi tag mới vào `.env`, chạy migration, bật API bản mới **bên cạnh** bản cũ; khi bản mới healthy và Nginx đã thấy IP của nó (15 giây) thì mới tắt bản cũ. Bản mới không healthy thì bỏ nó, bản cũ vẫn phục vụ. Sau đó `docker compose up -d --wait` đổi worker và Nginx. Nginx được tạo lại nên còn gián đoạn 1–2 giây ([11](11-nhat-ky-hieu-nang.md)).
Toàn bộ output ghi vào `deploy.log`, và SSH đứt giữa chừng thì script vẫn chạy hết.
3. Gọi `https://stride.huzgle.me/api/v1/categories` (qua Cloudflare) tới khi được 200, tối đa 1 phút.
4. Bước 2 hay 3 hỏng thì quay về tag và các file của bản trước (giữ ở `prev/`), job đỏ. Migration đã chạy thì không đảo lại được, nên migration phải theo expand → migrate → contract ([04](04-database.md) mục 6) để bản trước vẫn chạy trên schema mới.
5. Sau script, job `deploy` chạy E2E chỉ đọc trên tên miền thật ([07](07-test-plan.md) mục 4.6). Hỏng thì job đỏ nhưng bản mới vẫn chạy: xem [Deploy lỗi, cần rollback](#deploy-lỗi-cần-rollback).

Mỗi lần deploy ghi vào `/opt/stride/deploy.log`. VPS giữ image của bản đang chạy và bản trước; bản cũ hơn bị xoá (mỗi bản khoảng 1 GB). Khoá `flock` chặn hai lần deploy cùng lúc, kể cả khi chạy tay.

Cài một lần (chủ dự án làm, không gửi key hay IP qua chat, issue):

1. Trên máy dev, sinh key riêng cho deploy, không passphrase vì Actions không gõ được: `ssh-keygen -t ed25519 -f stride_deploy -N "" -C github-deploy`.
2. Trên VPS (đã có `deploy.sh` từ [Dựng VPS từ đầu](#dựng-vps-từ-đầu)), thêm vào `~/.ssh/authorized_keys` một dòng: `restrict,command="/opt/stride/deploy.sh" ` rồi nội dung `stride_deploy.pub`. Với key này VPS chỉ chạy `deploy.sh`, không mở shell, không chuyển tiếp cổng.

3. Trên máy dev, `ssh-keyscan -t ed25519 <IP của VPS>` cho dòng known_hosts; vân tay (`ssh-keygen -lf`) phải khớp với lúc SSH vào VPS lần đầu.
4. GitHub, Settings → Environments, tạo `production`; Deployment branches chỉ cho `main`. Thêm secret `DEPLOY_SSH_KEY` (cả file `stride_deploy`), `DEPLOY_HOST` (IP của VPS), `DEPLOY_KNOWN_HOSTS` (dòng ở bước 3). Cho smoke test: biến `SMOKE_EMAIL` và secret `SMOKE_PASSWORD` của một tài khoản khách đăng ký trên trang thật, không đặt đơn. Rồi xoá `stride_deploy` trên máy dev; mất thì sinh key mới.
5. Thử: Actions → Deploy → Run workflow trên `main`, hoặc trên VPS `./deploy.sh <sha>`.

Sau khi `up`, script khởi động lại Prometheus và Grafana để hai service đọc file của bản mới.

Trước khi đổi bản, `deploy.sh` chụp database vào `/backups/predeploy.dump` (một file, ghi đè mỗi lần): migration làm hỏng dữ liệu thì khôi phục từ đó.

`deploy.sh` không tự cập nhật (là forced command). Sửa nó trong repo thì lần deploy sau ghi cảnh báo vào log; chép lại bằng lệnh `curl` ở bước 3 của [Dựng VPS từ đầu](#dựng-vps-từ-đầu).

### Database đầy kết nối

**Dấu hiệu**

- p95 của **mọi** route tăng cùng lúc, không riêng route nào; `app_errors_total{code="INTERNAL_ERROR"}` tăng.
- `GET /readyz` trả 503: `SELECT 1` không xong trong 1 giây.
- Log `error` `unhandled error` có mã Prisma `P2028`: transaction chờ kết nối quá 10 giây (`maxWait` trong `transaction.repository.ts`).
- Log của PostgreSQL có `sorry, too many clients already`: tổng số kết nối đã chạm `max_connections` (mặc định 100).

**Kiểm tra**

```
   Ở production seed không ghi đè danh mục khi database đã có sản phẩm (chỉ tạo hay sửa tài khoản admin); muốn ghi đè thật thì thêm `-e SEED_FORCE=1`.
sql
-- Ai đang giữ kết nối, ở trạng thái nào
SELECT application_name, state, count(*) FROM pg_stat_activity
WHERE datname = current_database() GROUP BY 1, 2 ORDER BY 3 DESC;

-- Transaction chạy lâu nhất; `idle in transaction` lâu là kết nối bị giữ mà không làm gì
SELECT pid, state, now() - xact_start AS in_tx, left(query, 80) AS query FROM pg_stat_activity
WHERE datname = current_database() AND state <> 'idle' ORDER BY xact_start NULLS LAST LIMIT 20;

-- Truy vấn đang phải chờ khoá của truy vấn khác
SELECT pid, pg_blocking_pids(pid) AS blocked_by, now() - xact_start AS in_tx, left(query, 80) AS query
FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;
```

**Xử lý**

1. Có phiên `idle in transaction` hay phiên chặn những phiên khác mà không phải của API (thường là `psql` quên `COMMIT`): kết thúc nó bằng `SELECT pg_terminate_backend(<pid>);`. Transaction của API tự bị huỷ sau 15 giây (`timeout`), nên một phiên của API giữ lâu hơn thế là chuyện bất thường, cần đọc log quanh `requestId` của nó.
2. Đếm lại: (số tiến trình API + số worker) × `DATABASE_POOL_SIZE` phải nhỏ hơn `max_connections`, chừa khoảng 10 kết nối cho `psql` và `prisma migrate deploy`. Vượt thì giảm `DATABASE_POOL_SIZE` hoặc giảm số bản chạy, rồi khởi động lại.
3. Một truy vấn chậm giữ kết nối lâu thì `EXPLAIN ANALYZE` câu đó; nếu thiếu index thì thêm bằng migration.
4. Hết nghẽn thì `/readyz` trả 200 lại và p95 quay về mức cũ; xem lại sau 15 phút.

### Phát hiện tồn kho âm

Không có đường nào trong code đưa `stock` xuống dưới 0: trừ kho là `UPDATE … WHERE stock >= quantity`, và database có thêm ràng buộc `skus_stock_non_negative` (BR-03). Thấy tồn kho âm thì nghĩa là ràng buộc đã mất, hoặc có người sửa dữ liệu bằng tay. Bán quá số hàng đang có là lỗi mất tiền, nên xử lý ngay.

**Dấu hiệu**

- Trang tồn kho của quản trị có số âm, hoặc kho báo đếm thực tế ít hơn số đã bán.
- Log `error` `unhandled error` nhắc tới `skus_stock_non_negative`: ràng buộc vẫn còn và vừa chặn một lần ghi sai. Trường hợp này không có SKU nào âm, chỉ cần tìm câu lệnh đã ghi sai.

**Kiểm tra**

```sql
-- Ràng buộc còn không (phải ra một dòng)
SELECT conname FROM pg_constraint WHERE conname = 'skus_stock_non_negative';

-- SKU đang âm
SELECT id, stock, version FROM skus WHERE stock < 0;

-- Đơn chưa giao có SKU đó, mới nhất trước: đây là các đơn có thể không đủ hàng để giao
SELECT o.code, o.status, o.payment_status, oi.quantity, o.created_at
FROM order_items oi JOIN orders o ON o.id = oi.order_id
WHERE oi.sku_id = '<sku-id>' AND o.status IN ('PENDING', 'CONFIRMED')
ORDER BY o.created_at DESC;
```

**Xử lý**

1. Đếm hàng thực tế trong kho cho từng SKU âm.
2. Chọn các đơn không giao được, mới nhất trước, đủ để bù phần âm. Liên hệ khách rồi huỷ ở trang quản trị với lý do "Hết hàng". **Huỷ trước, sửa tồn kho sau**: huỷ đơn cộng trả số lượng vào `stock`, nên sửa trước thì huỷ sẽ cộng thêm hàng không có thật.
3. Đơn online đã thanh toán mà bị huỷ sẽ hiện ở bộ lọc "Cần hoàn tiền" của trang đơn hàng; hoàn tiền trên trang quản trị của VNPay.
4. Đặt tồn kho đúng số đếm được ở trang tồn kho (có kiểm `version`, nên không ghi đè lần sửa của người khác).
5. Ràng buộc mất thì thêm lại sau khi không còn dòng nào âm (còn dòng âm thì câu này báo lỗi):
   `ALTER TABLE skus ADD CONSTRAINT skus_stock_non_negative CHECK (stock >= 0);`
   Rồi tìm migration hay câu lệnh tay nào đã bỏ nó.

### Hàng đợi email bị nghẽn

Email đi theo đường outbox → Redis → worker → SMTP ([ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md)). Nghẽn ở khúc nào thì metric của khúc đó tăng. Đặt hàng vẫn chạy bình thường (FR-NTF-04); chỉ email đến muộn.

**Dấu hiệu**

| Thấy | Nghẽn ở | Log đi kèm |
|---|---|---|
| `outbox_lag_seconds` tăng mãi, `queue_jobs` trống | Redis hỏng, hoặc worker không chạy | `warn` `outbox relay failed`, `redis connection error` |
| `outbox_lag_seconds` thấp nhưng `queue_jobs{state="waiting"}` tăng mãi | Worker không lấy job, hoặc mỗi job chạy quá lâu | |
| `queue_jobs{state="failed"}` tăng | SMTP từ chối hoặc không kết nối được | `warn` `email failed, will retry`, rồi `error` `email failed, moved to dead-letter` |
| Prometheus báo target `worker` down | Worker đã chết | |

**Kiểm tra**, trên VPS trong `/opt/stride` (máy dev: thay `docker compose exec redis` bằng `docker exec stride-local-redis-1`, và hỏi thẳng `http://127.0.0.1:9465/metrics`):

```sh
docker compose ps worker redis
docker compose exec worker node -e "fetch('http://127.0.0.1:9465/metrics').then((r) => r.text()).then((t) => console.log(t.split('\n').filter((l) => /^(queue_jobs|outbox_lag)/.test(l)).join('\n')))"
# Redis: trả PONG, còn bộ nhớ; noeviction nên Redis đầy thì báo lỗi chứ không xoá job
docker compose exec redis redis-cli ping
docker compose exec redis redis-cli INFO memory | grep -E 'used_memory_human|maxmemory_human'
docker compose logs --tail 50 worker
```

```sql
-- Sự kiện chưa chuyển sang hàng đợi, cũ nhất trước
SELECT id, type, order_id, created_at FROM outbox_events
WHERE dispatched_at IS NULL ORDER BY created_at LIMIT 20;
```

Ở máy dev, mở Mailpit (http://localhost:8025) xem email có tới không. Ở chỗ khác, đọc lý do trong log `email failed` (sai mật khẩu SMTP, nhà cung cấp chặn vì gửi quá nhiều…).

**Xử lý**

1. Worker chết thì khởi động lại. Job chưa lấy vẫn nằm trong Redis, sự kiện chưa chuyển vẫn nằm trong outbox; không mất email nào.
2. Redis hỏng hay đầy thì sửa Redis trước (tăng bộ nhớ, dọn khoá không thuộc BullMQ). Relay tự chạy lại mỗi giây và đẩy phần còn tồn trong outbox; `jobId` là id sự kiện, nên đẩy lại không sinh email trùng.
3. SMTP lỗi thì sửa `SMTP_URL` trong `.env` rồi `docker compose up -d --no-deps worker`. Job còn đang thử lại sẽ tự gửi. Job đã vào hàng lỗi thì không tự gửi nữa; sau khi SMTP chạy lại, đẩy chúng về hàng chờ:

   ```sh
   docker compose exec worker node -e "const { Queue } = require('bullmq'); const q = new Queue('notifications', { connection: { url: process.env.REDIS_URL } }); q.retryJobs({ state: 'failed' }).finally(() => q.close())"
   ```

4. Xong thì `queue_jobs{state="waiting"}` và `outbox_lag_seconds` về gần 0 trong vài phút.

### Tìm nguyên nhân sự cố

Vừa deploy xong thì [rollback](#deploy-lỗi-cần-rollback) trước, tìm nguyên nhân sau. Còn lại đi theo cây:

```text
CÓ SỰ CỐ
├─ A. LỖI
│   ├─ 4xx ────────────► thường là luật nghiệp vụ: xem `code` (05-api mục 3)
│   ├─ 502 / 504 ──────► API chết hay treo: docker compose ps, logs api, logs web
│   └─ 500 ─► grep log theo mã tra cứu, đọc stack trace
│        ├─ lỗi Prisma, pg ──► database: hết kết nối, đầy đĩa, vi phạm ràng buộc
│        ├─ lỗi Redis, SMTP, VNPay, R2 ──► dịch vụ ngoài
│        └─ lỗi trong code ──► stack chỉ file và dòng
├─ B. CHẬM
│   ├─ Dashboard p95: mọi route cùng chậm ──► hết tài nguyên: docker stats, df -h, free -m
│   └─ Một route ─► mở trace, tìm thanh dài nhất
│        ├─ một câu SQL dài
│        │     ├─ FOR UPDATE, UPDATE ──► nghi chờ khoá: pg_stat_activity
│        │     └─ còn lại ──► EXPLAIN
│        │           ├─ Seq Scan bảng lớn ──► thiếu index
│        │           ├─ số dòng ước lượng lệch xa ──► ANALYZE bảng
│        │           └─ đọc quá nhiều dòng ──► sửa câu, phân trang
│        ├─ nhiều câu ngắn lặp lại ──► N+1
│        ├─ lời gọi ra ngoài dài ──► VNPay, Resend
│        └─ khoảng trống giữa các thanh ──► chờ kết nối pool, hoặc API bận CPU
└─ C. THIẾU KẾT QUẢ (email, trạng thái đơn)
      └─ outbox lag ─► hàng đợi (waiting, failed) ─► log worker
```

Mã tra cứu khách đọc được trên trang là `requestId` trong log; dòng đó có `trace_id` để mở [trace](#trace-adr-0025).

**Câu chậm**, trên VPS trong `/opt/stride`:

```sh
docker compose logs --since 1h postgres | grep 'duration:'   # câu chậm hơn 500 ms, không kèm tham số
docker compose exec postgres psql -U stride stride
```

```sql
-- Tốn nhiều thời gian nhất, cộng dồn
SELECT calls, round(mean_exec_time::numeric, 1) AS mean_ms, round(total_exec_time::numeric) AS total_ms,
       left(query, 100) FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;
SELECT pg_stat_statements_reset();   -- đếm lại từ đầu, ví dụ sau khi sửa

-- Đang chạy gì, ai chờ khoá của ai
SELECT pid, state, wait_event_type, pg_blocking_pids(pid), now() - query_start AS lau, left(query, 80)
FROM pg_stat_activity WHERE state <> 'idle' ORDER BY lau DESC;

-- Câu còn $1, $2 (từ trace hay pg_stat_statements)
EXPLAIN (GENERIC_PLAN) SELECT * FROM orders WHERE user_id = $1;
-- Có giá trị thật thì đo thời gian thật. ANALYZE chạy thật câu lệnh: UPDATE, DELETE phải bọc BEGIN … ROLLBACK
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders ORDER BY created_at DESC LIMIT 20;
```

### API trả lỗi 5xx

**Dấu hiệu:** cảnh báo "Hơn 5% request trả lỗi 5xx"; trang báo lỗi khi tải dữ liệu.

**Kiểm tra**, trên VPS trong `/opt/stride`:

```sh
docker compose ps -a                       # postgres, redis có healthy không
docker compose logs --since 15m api | grep -E '"level":(50|60)' | tail -20
docker compose logs --tail 30 postgres
df -h /                                    # đầy đĩa thì PostgreSQL dừng ghi
```

**Xử lý**

1. PostgreSQL chết hay treo: `docker compose up -d --wait postgres`; API tự nối lại, không cần khởi động.
2. Đầy đĩa: `docker image prune -a` rồi khởi động lại PostgreSQL.
3. Hết kết nối: [Database đầy kết nối](#database-đầy-kết-nối).
4. Lỗi bắt đầu ngay sau một lần deploy: [Deploy lỗi, cần rollback](#deploy-lỗi-cần-rollback).

### Migration lỗi giữa chừng

**Dấu hiệu:** deploy đỏ, log của `migrate` có `P3018` (câu SQL lỗi) hoặc `P3009` (còn một migration lỗi từ trước). Prisma ghi migration đó là thất bại và **từ chối chạy tiếp**, nên cả lần quay về bản trước cũng dừng ở bước migrate.

**Xử lý**, trên VPS trong `/opt/stride`:

1. Sao lưu trước: `docker compose exec backup sh -c 'pg_dump -Fc -f /backups/truoc-khi-sua.dump'`.
2. Xem migration nào lỗi và lỗi gì:
   `docker compose exec postgres psql -U stride -d stride -c "SELECT migration_name, logs FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL"`.
3. Mở file SQL của migration đó và kiểm xem câu nào đã kịp có hiệu lực (`\d <bảng>` trong psql). Phần đã chạy thì hoàn tác bằng tay, để database như trước migration.
4. Đánh dấu đã quay lại, bằng image có chứa migration đó (SHA của lần deploy lỗi):
   `STRIDE_TAG=<sha lỗi> docker compose run --rm --no-deps migrate node_modules/.bin/prisma migrate resolve --rolled-back <tên migration>`.
5. `./deploy.sh <SHA bản trước>` để cửa hàng chạy lại, rồi sửa migration bằng PR mới.

### Deploy lỗi, cần rollback

**Dấu hiệu**

- Job `deploy` đỏ.
- Hoặc deploy xanh nhưng sau đó bản mới lỗi: 5xx hay `app_errors_total` tăng trên dashboard, [SLO](#slo-sơ-bộ) tụt, khách báo lỗi.

**Kiểm tra**, trên VPS (`ssh stride-vps`):

```sh
cd /opt/stride
tail -20 deploy.log          # "deploy <mới>, bản trước <cũ>", rồi "xong" hoặc "lỗi …, quay về …"
grep '^STRIDE_TAG=' .env     # bản đang chạy
docker compose ps -a
docker compose logs --tail 50 migrate api worker web
```

**Xử lý**

1. **Deploy đỏ, log có "lỗi <mới>, quay về <cũ>"**: `deploy.sh` đã tự quay về bản trước. Trên VPS không cần làm gì; sửa lỗi trên nhánh mới, mở PR.
2. **Deploy xanh nhưng bản mới có lỗi**: quay về bản trước bằng chính script deploy, với SHA "bản trước" trong `deploy.log`:

   ```sh
   ./deploy.sh <SHA bản trước>
   ```

   Không vào được VPS thì chạy lại job `deploy` của lần gộp trước trên GitHub (Actions → Deploy → lần chạy đó → Re-run jobs), cùng kết quả. Image của bản trước còn trên VPS; bản cũ hơn thì script kéo lại từ GHCR. Đây chỉ là chặn tạm: lần gộp sau vào `main` lại deploy code mới, nên cùng lúc mở PR `git revert` commit lỗi.
3. **Log có "quay về <cũ> cũng lỗi"**: hai bản đều không lên, nên lỗi nằm ở thứ không đi theo image. Xem theo thứ tự: biến môi trường sai (API, worker thoát ngay và in tên biến, xem log), đầy đĩa (`df -h`, `docker system df`), PostgreSQL không healthy. Sửa rồi chạy lại `./deploy.sh <SHA>`.

**Khi không quay về được vì migration**

Migration không chạy ngược: bản cũ chạy trên schema đã đổi. `prisma migrate deploy` của bản cũ bỏ qua migration nó không biết ("No pending migrations", đã thử với một dòng lạ trong `_prisma_migrations`), nên quay về vẫn chạy được, miễn migration mới chỉ là bước **expand**: thêm bảng, thêm cột cho phép null hay có mặc định ([04](04-database.md) mục 6). Nếu migration xoá hay đổi tên cột, hoặc thêm ràng buộc mà bản cũ vi phạm, bản cũ lỗi ngay khi chạm tới chỗ đó. Khi đó:

1. **Sửa tới** (cách mặc định): commit sửa lỗi trên bản mới, đi qua PR và deploy như thường. Cần cột cũ thì thêm lại bằng migration mới; dữ liệu của cột đã xoá thì mất.
2. **Dữ liệu đã hỏng, sửa tới không cứu được**: `pg_dump` bản hiện tại để đối chiếu, rồi khôi phục từ backup ("Khôi phục từ backup", INF-30). Đơn đặt từ lúc backup tới lúc khôi phục bị mất, phải đối chiếu tay với email đã gửi và giao dịch VNPay.

Để không rơi vào trường hợp này: PR có migration ghi rõ nó là bước nào trong expand → migrate → contract, và bước contract chỉ gộp khi bản đang chạy đã không còn đọc, ghi cột đó.

### Đổi JWT_SECRET

Khi khoá có thể đã lộ, hay theo lịch. Khách đang đăng nhập không bị đăng xuất, vì API nhận cả khoá cũ trong lúc chuyển (INF-21, [06](06-security.md) mục 6).

1. Trên VPS, trong `/opt/stride/.env`: chép giá trị đang có của `JWT_SECRET` sang `JWT_SECRET_PREVIOUS`, rồi đặt `JWT_SECRET` là khoá mới (`openssl rand -hex 32`). Không in khoá ra màn hình hay log.
2. `docker compose up -d --no-deps --wait api`. Từ giờ token mới ký bằng khoá mới; token cũ vẫn dùng được tới khi hết hạn.
3. Chờ hết `ACCESS_TOKEN_TTL` (15 phút): mọi token ký bằng khoá cũ đã hết hạn, trình duyệt tự lấy token mới bằng refresh token.
4. Để trống `JWT_SECRET_PREVIOUS`, chạy lại bước 2.

Khoá đã lộ thật thì không đặt `JWT_SECRET_PREVIOUS`: đổi thẳng `JWT_SECRET` rồi làm bước 2. Token ký bằng khoá cũ, kể cả token kẻ gian tự ký, hết dùng được ngay. Khách không phải đăng nhập lại: refresh token không phụ thuộc khoá này, trình duyệt chỉ lấy access token mới.

### Khung bảo trì để đo tải

Dùng khi đo hiệu năng trên máy thật. Bản demo dừng khoảng một giờ; bộ đo (`compose.perf.yaml`) có database, Redis, API, Nginx riêng dùng đúng image của commit cần đo, nên dữ liệu thật không bị đụng.

**Trước một ngày.** Ghi giờ đo (buổi tối) vào issue của story. k6 chạy bằng Docker trên máy của chủ dự án; IP của máy đó không ghi vào issue, PR hay chat.

**Mở đường cho máy k6.** Trong Network Security Group của VPS, thêm luật TCP cổng `8443`, nguồn "My IP address" của máy k6; IP mạng nhà có thể đổi, nên thêm gần giờ đo. Nginx của bộ đo nghe ở cổng này; cổng 80, 443 vẫn chỉ phục vụ Cloudflare. `ufw` không cần mở thêm: Docker tự ghi luật iptables cho cổng của container, đứng trước luật của `ufw`, nên Network Security Group là lớp chặn duy nhất cho cổng này.

**Đo.**

1. Ghi "CPU Credits Remaining" của VPS (Azure Portal → máy ảo → Metrics) trước mỗi lần đo.
2. Trên VPS, lấy file của bộ đo, dừng bản demo, bật bộ đo kèm trang bảo trì:

   ```sh
   cd /opt/stride && export COMPOSE_FILE=/opt/stride/compose.prod.yaml
   sha=<SHA đầy đủ của commit cần đo>
   main=<SHA mới nhất của main>             # file của bộ đo; commit cũ có thể chưa có
   curl -fsSL "https://codeload.github.com/hungle123-dev/stride/tar.gz/$main" |
     tar -xz --strip-components=1 "stride-$main/compose.perf.yaml" "stride-$main/infra/perf"
   perf() { docker compose -f compose.perf.yaml -f infra/perf/drop.compose.yaml -f infra/perf/full.compose.yaml "$@"; }
   docker compose stop                       # dừng bản demo, giữ nguyên volume
   export PERF_ADMIN_PASSWORD=$(openssl rand -hex 16)   # máy k6 cần cùng giá trị này
   export STRIDE_TAG=$sha
   perf up -d --wait   # lần đầu seed lớn và sinh lịch sử bán hàng mất vài phút
   ```

3. Trong lúc đo, ghi CPU và RAM từng container: `while sleep 5; do date -u +%T; docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}'; done > stats.log`.
   `drop.compose.yaml` thay khoá ký token và khoá VNPay bằng giá trị chỉ dùng để đo, và cho Nginx nhận tên `web`; khoá thật trong `.env` không rời VPS. `full.compose.yaml` thêm worker, log, trace, Prometheus, Tempo như bản thật; thư của bộ đo vào Mailpit.

   Đang đo thì không gộp gì vào `main`: deploy tự động sẽ bật lại bản demo giữa chừng.
4. Trên máy k6 (Git Bash hay Linux), trong thư mục `apps/api/perf` của main, chạy lần lượt từng bài:

   ```sh
   export TARGET_IP=<IP của VPS> PERF_SSH=stride-vps PERF_PASSWORD=<PERF_ADMIN_PASSWORD ở bước 2>
   k6() { docker run --rm -i -e API_URL=https://web:8443 -e TARGET_IP -e PERF_PASSWORD \
     -e INSECURE_TLS=1 "$@" grafana/k6:2.4.0 run --quiet - ; }
   k6 < products-k6.js                       # mốc NFR-01: 20 người dùng, 30 giây
   k6 < browse-k6.js                         # khách xem và đặt đơn, bậc 20 → 300
   k6 < login-k6.js                          # đăng nhập dồn dập, 0 → 120 lượt mỗi giây
   bash drop-run.sh spread                   # 1.000 người tranh 100 đôi; rồi: one
   k6 -e LEVELS=100,100,100,100,100,100 -e STEP_SECONDS=300 < browse-k6.js   # 30 phút: có chậm dần không
   ```

   `TARGET_IP` gửi request thẳng tới VPS mà vẫn mang tên Nginx chờ. `INSECURE_TLS=1` vì chứng chỉ của VPS không cấp cho tên `web`. Bộ đo đặt giới hạn tốc độ rất cao: k6 bắn từ một IP, giữ 300 request/phút thì chỉ đo được bộ giới hạn. `browse-k6.js` in bảng từng bậc; điểm gãy là bậc đầu tiên "KHÔNG ĐẠT" (p95 > 300 ms hoặc lỗi > 1%). Đổi bậc bằng `-e LEVELS=20,60,100 -e STEP_SECONDS=90`.
   **Trước `browse-k6.js` và `login-k6.js`, nới trần đăng nhập theo IP** (100 lần mỗi 15 phút), nếu không k6 nhận 429 và số đo sai. Chỉ làm trên Redis của bộ đo, chạy lại trước mỗi bài vì hết hạn sau 15 phút:

   ```sh
   ssh stride-vps 'R="docker exec stride-perf-redis-1 redis-cli"; for k in $($R --scan --pattern "rl:*"); do $R del "$k" >/dev/null; done
     ip=${SSH_CLIENT%% *}; $R hset "rl:login-ip:$ip" start $(date +%s%3N) hits -1000000000; $R pexpire "rl:login-ip:$ip" 900000'
   ```

5. Câu nào tốn nhất, xoá số đếm trước lần đo sau:

   ```sh
   perf exec postgres psql -U stride -c "SELECT calls, round(mean_exec_time::numeric, 1) AS mean_ms, round(total_exec_time::numeric) AS total_ms, left(query, 100) FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10"
   perf exec postgres psql -U stride -c "SELECT pg_stat_statements_reset()"
   ```

6. Đo hai mức CPU: lần đầu khi còn credit; lần sau khi credit đã cạn, chỉ còn mức nền. Credit còn nhiều thì chạy `browse-k6.js` với `-e LEVELS=300 -e STEP_SECONDS=600` cho tới khi metric về gần 0, rồi đo lại. Ghi credit trước và sau mỗi lần.

**Kết thúc.**

```sh
perf down                                  # giữ volume perfdata cho lần đo sau; `down -v` khi story xong
docker compose up -d --wait                # bật lại bản demo
curl -fsS -o /dev/null https://stride.huzgle.me/api/v1/categories && echo ok
```

Xoá luật cổng `8443` trong Network Security Group. Ghi số vào [11](11-nhat-ky-hieu-nang.md): commit, credit trước và sau, bảng của `browse-k6.js`, CPU từng container ở bậc gãy, các câu đứng đầu `pg_stat_statements`.
### Đo đợt mở bán

Chạy trên máy dev (Git Bash hay Linux), không đụng cửa hàng thật. Kết quả và cách đọc: [11](11-nhat-ky-hieu-nang.md#mở-bán-2026-12-26).

```sh
docker build -f apps/api/Dockerfile -t ghcr.io/hungle123-dev/stride-api:perf-local .
docker build -f apps/web/Dockerfile -t ghcr.io/hungle123-dev/stride-web:perf-local .
mkdir -p certs && MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=web -keyout certs/origin.key -out certs/origin.pem
export STRIDE_TAG=perf-local PERF_ADMIN_PASSWORD=$(openssl rand -hex 16)
docker compose -f compose.perf.yaml -f infra/perf/drop.compose.yaml up -d --wait web
bash apps/api/perf/drop-run.sh spread   # rồi: one
docker compose -f compose.perf.yaml -f infra/perf/drop.compose.yaml down
```

