#!/usr/bin/env bash
# Deploy một commit của main lên VPS (INF-27, ADR-0014). Nằm ở /opt/stride/deploy.sh và là forced
# command của key deploy trong ~stride/.ssh/authorized_keys: GitHub Actions chỉ gửi được SHA của
# commit (SSH_ORIGINAL_COMMAND), không chạy được lệnh nào khác. Chạy tay: ./deploy.sh <sha>
set -euo pipefail

REPO=hungle123-dev/stride
SITE=https://stride.huzgle.me
self=$(readlink -f "$0")
cd /opt/stride
export COMPOSE_FILE=/opt/stride/compose.prod.yaml

tag=${SSH_ORIGINAL_COMMAND:-${1:-}}
if ! [[ $tag =~ ^[0-9a-f]{40}$ ]]; then
  echo "cần SHA đầy đủ (40 ký tự hex) của commit, nhận '$tag'" >&2
  exit 2
fi

# Workflow đã không chạy chồng (concurrency); khoá này chặn thêm trường hợp chạy tay cùng lúc
exec 9>.deploy.lock
flock -n 9 || { echo 'đang có lần deploy khác' >&2; exit 3; }

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a deploy.log; }
previous=$(sed -n 's/^STRIDE_TAG=//p' .env)

# compose.prod.yaml đi cùng commit nên lấy đúng bản của SHA này. Script này thì không tự cập nhật
# (là forced command): khác bản trong repo thì chỉ cảnh báo, chép lại theo 08-operations.
curl -fsSL -o compose.next.yaml "https://raw.githubusercontent.com/$REPO/$tag/compose.prod.yaml"
curl -fsSL "https://raw.githubusercontent.com/$REPO/$tag/infra/deploy/deploy.sh" | cmp -s - "$self" ||
  log "cảnh báo: deploy.sh trên VPS khác bản trong repo ở $tag"

# Kéo image trước khi đổi gì: GHCR lỗi thì bản đang chạy vẫn nguyên
STRIDE_TAG=$tag docker compose -f compose.next.yaml pull --quiet

switch_to() { cp "$2" compose.prod.yaml && sed -i "s/^STRIDE_TAG=.*/STRIDE_TAG=$1/" .env; }
# `--wait`: migrate thoát mã 0, API, worker, Nginx healthy. Rồi gọi qua tên miền như khách:
# Cloudflare → Nginx → API → PostgreSQL.
start() {
  docker compose up -d --remove-orphans --wait --wait-timeout 180 || return 1
  for _ in $(seq 12); do
    curl -fsS -o /dev/null --max-time 10 "$SITE/api/v1/categories" && return 0
    sleep 5
  done
  return 1
}

cp compose.prod.yaml compose.prev.yaml
log "deploy $tag, bản trước $previous"
switch_to "$tag" compose.next.yaml
if ! start; then
  docker compose logs --tail 30 migrate api worker web >&2 || true
  # Migration đã chạy thì không đảo lại; bản trước vẫn chạy được nhờ expand → migrate → contract
  log "lỗi $tag, quay về $previous"
  switch_to "$previous" compose.prev.yaml
  start || log "quay về $previous cũng lỗi: xem runbook Deploy lỗi trong 08-operations"
  exit 1
fi
log "xong $tag"

# Giữ image của bản đang chạy và bản trước để quay về không cần kéo lại; mỗi bản khoảng 1 GB
docker images --format '{{.Repository}}:{{.Tag}}' | grep "^ghcr.io/${REPO%%/*}/stride-" |
  grep -v -e ":$tag\$" -e ":$previous\$" | xargs -r docker rmi >/dev/null || true
rm -f compose.next.yaml
