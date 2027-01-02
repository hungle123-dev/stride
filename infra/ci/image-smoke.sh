#!/usr/bin/env bash
# Chạy thử chính compose.prod.yaml (INF-26) với image vừa build; infra/ci/compose.smoke.yaml chỉ
# đổi cổng và tên miền. Dùng ở job `image` của CI; chạy được cả trên máy sau khi build:
#   docker build -f apps/api/Dockerfile -t ghcr.io/hungle123-dev/stride-api:ci .
#   docker build -f apps/web/Dockerfile -t ghcr.io/hungle123-dev/stride-web:ci .
#   bash infra/ci/image-smoke.sh
set -euo pipefail

export STRIDE_TAG=${STRIDE_TAG:-ci}
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
# Git Bash trên Windows tự đổi đường dẫn kiểu /tmp và cả "/CN=..." khi gọi openssl, docker
if command -v cygpath >/dev/null; then
  WORK=$(cygpath -m "$WORK"); ROOT=$(cygpath -m "$ROOT"); export MSYS_NO_PATHCONV=1
fi
BASE=https://localhost:18443

# Thư mục dự án là WORK: `.env` và `./certs` của compose.prod.yaml đọc từ đó, như /opt/stride trên VPS
compose() {
  docker compose -p stride-smoke --project-directory "$WORK" \
    -f "$ROOT/compose.prod.yaml" -f "$ROOT/infra/ci/compose.smoke.yaml" "$@"
}
cleanup() { docker rm -f smoke-web-cf >/dev/null 2>&1 || true; compose down -v --remove-orphans >/dev/null 2>&1 || true; }
# Hỏng thì in log trước khi xoá container, để log CI còn thấy nguyên nhân
on_exit() {
  status=$?
  if [ "$status" -ne 0 ]; then compose logs --tail 40 migrate api worker web || true; fi
  cleanup
}
trap on_exit EXIT

wait_healthy() {
  for _ in $(seq 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$1")" = healthy ] && return 0
    sleep 2
  done
  echo "$1 không healthy"; docker logs "$1" | tail -20; return 1
}

# Ghi rõ điều đang kiểm, để log CI đọc được
expect() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: muốn '$3', nhận '$2'"; exit 1; fi; }

# Giống infra/deploy/env.example. Secret sinh ngẫu nhiên vì image chạy NODE_ENV=production
cat > "$WORK/.env" <<ENV
STRIDE_TAG=$STRIDE_TAG
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_DB_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 32)
TOTP_ENCRYPTION_KEY=$(openssl rand -base64 32)
WEB_ORIGIN=$BASE
VNPAY_TMN_CODE=SMOKETS1
VNPAY_HASH_SECRET=$(openssl rand -hex 16)
GRAFANA_ADMIN_PASSWORD=$(openssl rand -hex 16)
# Giá trị giả, đủ để qua bước kiểm cấu hình; không có gì được gửi đi
RESEND_API_KEY=smoke
GRAFANA_ALERT_EMAIL=ops@example.com
R2_ACCOUNT_ID=smoke
R2_BUCKET_BACKUPS=smoke
R2_BACKUP_ACCESS_KEY_ID=smoke
R2_BACKUP_SECRET_ACCESS_KEY=smoke
ENV
mkdir "$WORK/certs" "$WORK/infra"
# deploy.sh đặt thư mục này cạnh compose.prod.yaml trên VPS
cp -R "$ROOT/infra/observability" "$WORK/infra/"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=localhost" \
  -keyout "$WORK/certs/origin.key" -out "$WORK/certs/origin.pem" 2>/dev/null

cleanup
# Như infra/deploy/deploy.sh: `--wait` chờ migrate thoát mã 0 và API, worker, Nginx healthy
compose up -d --quiet-pull --wait --wait-timeout 180
expect "migration xong trước khi API chạy" "$(docker inspect -f '{{.State.ExitCode}}' "$(compose ps -aq migrate)")" 0

# Seed production: danh mục và một admin, mật khẩu truyền lúc chạy (08-operations, Dựng VPS từ đầu)
password=$(openssl rand -hex 12)
compose run --rm --no-deps -T -e SEED_ADMIN_EMAIL=ops@example.com -e SEED_ADMIN_PASSWORD="$password" \
  api node dist-seed/prisma/seed.js >/dev/null

c() { curl -sk --resolve localhost:18443:127.0.0.1 "$@"; }
expect "HTTP chuyển sang HTTPS" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: localhost' http://127.0.0.1:18080/)" 301
expect "tên miền lạ bị từ chối" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: evil.test' http://127.0.0.1:18080/ || true)" 000
expect "trang của React Router trả index.html" "$(c -o /dev/null -w '%{http_code}' "$BASE/san-pham/khong-co")" 200
expect "index.html không cache" "$(c -D - -o /dev/null "$BASE/" | grep -i '^cache-control' | tr -d '\r' | cut -d' ' -f2-)" no-cache
expect "trang có CSP" "$(c -D - -o /dev/null "$BASE/" | grep -ci '^content-security-policy')" 1
asset=$(c "$BASE/" | grep -oE '/assets/[^"]+\.js' | head -1)
expect "asset cache một năm" "$(c -D - -o /dev/null "$BASE$asset" | grep -i '^cache-control' | tr -d '\r' | cut -d' ' -f2-)" "public, max-age=31536000, immutable"
expect "favicon cache một ngày" "$(c -D - -o /dev/null "$BASE/favicon.svg" | grep -i '^cache-control' | tr -d '\r' | cut -d' ' -f2-)" "public, max-age=86400"
expect "asset không có thì 404" "$(c -o /dev/null -w '%{http_code}' "$BASE/assets/khong-co.js")" 404
expect "/api/ tới API qua Nginx" "$(c -o /dev/null -w '%{http_code}' "$BASE/api/v1/categories")" 200
h() { c -D - -o /dev/null "$BASE$1" | tr -d '\r' | grep -i "^$2:" | cut -d' ' -f2- || true; }
first=$(h /api/v1/sports x-request-id); second=$(h /api/v1/sports x-request-id)
expect "danh mục trả từ cache vẫn có mã request riêng" "$([ -n "$second" ] && [ "$first" != "$second" ] && echo khac)" khac
expect "Nginx giữ bản danh mục" "$(compose logs web | grep -c 'GET /api/v1/sports .* HIT' | grep -c '^[1-9]')" 1
expect "không lộ hạn của cache" "$(h /api/v1/sports x-accel-expires)" ""
expect "seed có sản phẩm" "$(c "$BASE/api/v1/products" | grep -cE '"total":[1-9]')" 1
expect "admin seed đăng nhập được" "$(c -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
  -d "{\"email\":\"ops@example.com\",\"password\":\"$password\"}" "$BASE/api/v1/auth/login")" 200
expect "/readyz của API" "$(compose exec -T api node -e "fetch('http://127.0.0.1:3000/readyz').then((r) => console.log(r.status))")" 200
expect "API và worker dùng vai ít quyền" "$(compose exec -T postgres psql -U stride -d stride -tAc "SELECT string_agg(DISTINCT usename, ',') FROM pg_stat_activity WHERE datname = 'stride' AND client_addr IS NOT NULL")" stride_app
expect "/metrics không ra ngoài" "$(c "$BASE/metrics" | grep -c '^# HELP' || true)" 0

# INF-29: Prometheus hỏi được API và worker qua mạng của Compose; lần hỏi đầu sau tối đa 15 giây
targets_up() { compose exec -T prometheus wget -qO- 'http://127.0.0.1:9090/api/v1/query?query=sum(up)' | grep -oE '"[0-9]+"\]' | tr -d '"]'; }
for _ in $(seq 15); do [ "$(targets_up)" = 2 ] && break; sleep 2; done
expect "Prometheus thấy API và worker" "$(targets_up)" 2
expect "Grafana chạy" "$(compose exec -T grafana wget -qO- http://127.0.0.1:3000/api/health | grep -c '"database": *"ok"')" 1

# INF-77: dịch vụ giám sát bên ngoài hỏi /readyz qua Nginx. Mất database thì phải báo hỏng, và hỏi
# dồn không được dội vào database
ready() { c -o /dev/null -w '%{http_code}' -H "Origin: https://x$1.test" "$BASE/readyz?x=$1"; }
expect "/readyz qua Nginx" "$(ready 0)" 200
for i in 1 2 3; do ready "$i" >/dev/null; done
expect "/readyz nhớ 10 giây, đổi query hay Origin không lách được" "$(compose logs web | grep -c 'GET /readyz .* HIT' | grep -c '^[3-9]')" 1
compose stop postgres >/dev/null 2>&1
sleep 11
expect "/readyz báo hỏng khi mất database" "$(ready 4)" 503
compose start postgres >/dev/null 2>&1
wait_healthy "$(compose ps -q postgres)"

# Cấu hình production (không đặt NGINX_ALLOW_NON_CLOUDFLARE): kết nối không đến từ Cloudflare bị cắt
docker run -d --name smoke-web-cf --network stride-smoke_default -p 127.0.0.1:18444:443 -e SERVER_NAME=localhost \
  -v "$WORK/certs:/etc/nginx/certs:ro" "ghcr.io/hungle123-dev/stride-web:$STRIDE_TAG" >/dev/null
wait_healthy smoke-web-cf
expect "chỉ nhận kết nối từ Cloudflare" "$(curl -sk -o /dev/null -w '%{http_code}' --resolve localhost:18444:127.0.0.1 https://localhost:18444/ || true)" 000

# docker stop gửi SIGTERM; cả API và worker phải tắt êm (08-operations mục 6)
compose stop api worker >/dev/null 2>&1
expect "API thoát mã 0" "$(docker inspect -f '{{.State.ExitCode}}' "$(compose ps -aq api)")" 0
expect "worker thoát mã 0" "$(docker inspect -f '{{.State.ExitCode}}' "$(compose ps -aq worker)")" 0
