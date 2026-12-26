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

# Đang đổi bản mà SSH đứt thì vẫn phải chạy hết: bỏ qua HUP; `tee -p` ghi tiếp vào file khi
# đầu bên kia không còn đọc, nên không lệnh nào chết vì không in ra được
trap '' HUP
exec > >(tee -ipa deploy.log) 2>&1
log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }
previous=$(sed -n 's/^STRIDE_TAG=//p' .env)

# Mọi file VPS cần đi cùng commit: compose.prod.yaml và những gì nó mount. Lấy đúng SHA này vào
# next/. Script này thì không tự cập nhật (là forced command): khác bản trong repo thì chỉ cảnh
# báo, chép lại theo 08-operations.
FILES=(compose.prod.yaml infra/observability)
rm -rf next && mkdir next
curl -fsSL "https://codeload.github.com/$REPO/tar.gz/$tag" |
  tar -xz -C next --strip-components=1 "${FILES[@]/#/stride-$tag/}"
curl -fsSL "https://raw.githubusercontent.com/$REPO/$tag/infra/deploy/deploy.sh" | cmp -s - "$self" ||
  log "cảnh báo: deploy.sh trên VPS khác bản trong repo ở $tag"

# Kéo image trước khi đổi gì: GHCR lỗi thì bản đang chạy vẫn nguyên
STRIDE_TAG=$tag docker compose --project-directory . -f next/compose.prod.yaml pull --quiet

# Đặt các file của một bản (thư mục next/ hay prev/) vào chỗ, kèm tag trong .env
switch_to() {
  rm -rf infra && cp -R "$2/." . && sed -i "s/^STRIDE_TAG=.*/STRIDE_TAG=$1/" .env
}
# `--wait`: migrate thoát mã 0, các service còn lại chạy và healthy. Rồi gọi qua tên miền như
# khách: Cloudflare → Nginx → API → PostgreSQL.
start() {
  docker compose up -d --remove-orphans --wait --wait-timeout 180 || return 1
  # infra/ vừa được thay, mà `up` không tạo lại hai service này: mount của chúng còn trỏ vào thư
  # mục đã xoá. Lỗi ở đây chỉ cảnh báo, không đáng để quay ngược bản đang bán hàng.
  docker compose restart prometheus grafana || log 'cảnh báo: không khởi động lại được giám sát'
  for _ in $(seq 12); do
    curl -fsS -o /dev/null --max-time 10 "$SITE/api/v1/categories" && return 0
    sleep 5
  done
  return 1
}

rm -rf prev && mkdir prev && cp compose.prod.yaml prev/ && { [ ! -d infra ] || cp -R infra prev/; }
log "deploy $tag, bản trước $previous"
switch_to "$tag" next
if ! start; then
  docker compose logs --tail 30 migrate api worker web || true
  # Migration đã chạy thì không đảo lại; bản trước vẫn chạy được nhờ expand → migrate → contract
  log "lỗi $tag, quay về $previous"
  switch_to "$previous" prev
  start || log "quay về $previous cũng lỗi: xem runbook Deploy lỗi trong 08-operations"
  exit 1
fi
log "xong $tag"

# Giữ image của bản đang chạy và bản trước để quay về không cần kéo lại; mỗi bản khoảng 1 GB
docker images --format '{{.Repository}}:{{.Tag}}' | grep "^ghcr.io/${REPO%%/*}/stride-" |
  grep -v -e ":$tag\$" -e ":$previous\$" | xargs -r docker rmi >/dev/null || true
rm -rf next
