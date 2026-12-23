#!/usr/bin/env bash
# Chạy thử image API và web trong một mạng Docker riêng, giống Compose production (ADR-0014).
# Dùng ở job `image` của CI; chạy được cả trên máy sau khi build hai image:
#   docker build -f apps/api/Dockerfile -t stride-api:ci .
#   docker build -f apps/web/Dockerfile -t stride-web:ci .
#   bash infra/ci/image-smoke.sh
set -euo pipefail

API_IMAGE=${API_IMAGE:-stride-api:ci}
WEB_IMAGE=${WEB_IMAGE:-stride-web:ci}
NET=stride-smoke
WORK=$(mktemp -d)
# Git Bash trên Windows tự đổi đường dẫn kiểu /tmp và cả "/CN=..." khi gọi openssl, docker
if command -v cygpath >/dev/null; then WORK=$(cygpath -m "$WORK"); export MSYS_NO_PATHCONV=1; fi
BASE=https://localhost:18443

cleanup() { docker rm -f smoke-pg smoke-redis api smoke-worker smoke-web smoke-web-cf >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; }
# Hỏng thì in log trước khi xoá container, để log CI còn thấy nguyên nhân
on_exit() {
  status=$?
  if [ "$status" -ne 0 ]; then
    for name in api smoke-worker smoke-web; do echo "== log $name"; docker logs "$name" 2>&1 | tail -40 || true; done
  fi
  cleanup
}
trap on_exit EXIT
cleanup

wait_healthy() {
  for _ in $(seq 40); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$1")" = healthy ] && return 0
    sleep 2
  done
  echo "$1 không healthy"; docker logs "$1" | tail -20; return 1
}

# Ghi rõ điều đang kiểm, để log CI đọc được
expect() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: muốn '$3', nhận '$2'"; exit 1; fi; }

docker network create "$NET" >/dev/null
docker run -d --name smoke-pg --network "$NET" --health-cmd "pg_isready -U stride" --health-interval 2s \
  -e POSTGRES_USER=stride -e POSTGRES_PASSWORD=stride -e POSTGRES_DB=stride postgres:17-alpine >/dev/null
docker run -d --name smoke-redis --network "$NET" redis:8-alpine >/dev/null
wait_healthy smoke-pg

# Secret sinh ngẫu nhiên mỗi lần chạy: image chạy NODE_ENV=production, không nhận giá trị mẫu
cat > "$WORK/env" <<EOF
DATABASE_URL=postgresql://stride:stride@smoke-pg:5432/stride
REDIS_URL=redis://smoke-redis:6379
JWT_SECRET=$(openssl rand -hex 32)
VNPAY_TMN_CODE=SMOKETS1
VNPAY_HASH_SECRET=$(openssl rand -hex 16)
TRUST_PROXY=1
WEB_ORIGIN=$BASE
EOF
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=localhost" \
  -keyout "$WORK/origin.key" -out "$WORK/origin.pem" 2>/dev/null

run() { docker run --network "$NET" --env-file "$WORK/env" "$@"; }
run --rm "$API_IMAGE" node_modules/.bin/prisma migrate deploy
# Tên container `api` là tên mà Nginx tìm (API_UPSTREAM mặc định api:3000)
run -d --name api "$API_IMAGE" >/dev/null
run -d --name smoke-worker -e HEALTHCHECK_URL=http://127.0.0.1:9465/metrics "$API_IMAGE" node dist/worker.js >/dev/null
docker run -d --name smoke-web --network "$NET" -p 127.0.0.1:18080:80 -p 127.0.0.1:18443:443 \
  -e SERVER_NAME=localhost -e NGINX_ALLOW_NON_CLOUDFLARE=1 -v "$WORK:/etc/nginx/certs:ro" "$WEB_IMAGE" >/dev/null
for name in api smoke-worker smoke-web; do wait_healthy "$name"; done

c() { curl -sk --resolve localhost:18443:127.0.0.1 "$@"; }
expect "HTTP chuyển sang HTTPS" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: localhost' http://127.0.0.1:18080/)" 301
expect "tên miền lạ bị từ chối" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: evil.test' http://127.0.0.1:18080/ || true)" 000
expect "trang của React Router trả index.html" "$(c -o /dev/null -w '%{http_code}' "$BASE/san-pham/khong-co")" 200
expect "index.html không cache" "$(c -D - -o /dev/null "$BASE/" | grep -i '^cache-control' | tr -d '\r' | cut -d' ' -f2-)" no-cache
expect "trang có CSP" "$(c -D - -o /dev/null "$BASE/" | grep -ci '^content-security-policy')" 1
asset=$(c "$BASE/" | grep -oE '/assets/[^"]+\.js' | head -1)
expect "asset cache một năm" "$(c -D - -o /dev/null "$BASE$asset" | grep -i '^cache-control' | tr -d '\r' | cut -d' ' -f2-)" "public, max-age=31536000, immutable"
expect "asset không có thì 404" "$(c -o /dev/null -w '%{http_code}' "$BASE/assets/khong-co.js")" 404
expect "/api/ tới API qua Nginx" "$(c -o /dev/null -w '%{http_code}' "$BASE/api/v1/categories")" 200
expect "/readyz của API" "$(docker exec api node -e "fetch('http://127.0.0.1:3000/readyz').then((r) => console.log(r.status))")" 200
expect "/metrics không ra ngoài" "$(c "$BASE/metrics" | grep -c '^# HELP' || true)" 0

# Cấu hình production (không đặt NGINX_ALLOW_NON_CLOUDFLARE): kết nối không đến từ Cloudflare bị cắt
docker run -d --name smoke-web-cf --network "$NET" -p 127.0.0.1:18444:443 -e SERVER_NAME=localhost \
  -v "$WORK:/etc/nginx/certs:ro" "$WEB_IMAGE" >/dev/null
wait_healthy smoke-web-cf
expect "chỉ nhận kết nối từ Cloudflare" "$(curl -sk -o /dev/null -w '%{http_code}' --resolve localhost:18444:127.0.0.1 https://localhost:18444/ || true)" 000

# docker stop gửi SIGTERM; cả API và worker phải tắt êm (08-operations mục 6)
docker stop api smoke-worker >/dev/null
expect "API thoát mã 0" "$(docker inspect -f '{{.State.ExitCode}}' api)" 0
expect "worker thoát mã 0" "$(docker inspect -f '{{.State.ExitCode}}' smoke-worker)" 0
