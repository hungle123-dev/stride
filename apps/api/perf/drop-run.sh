#!/usr/bin/env bash
# Một lượt đo đợt mở bán trên bộ đo đang chạy (docs/08-operations.md, "Đo đợt mở bán").
# Dùng: bash apps/api/perf/drop-run.sh spread|one   (100 đôi chia 5 size, hoặc dồn một size)
# Đo VPS: đặt PERF_SSH=<user>@<máy> và TARGET_IP=<IP>; k6 vẫn chạy ở máy này, database đọc qua SSH.
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")"
here="$(pwd -W 2>/dev/null || pwd)"
# SQL đi qua stdin để không phải lồng dấu nháy qua SSH
psql() { echo "$1;" | ${PERF_SSH:+ssh "$PERF_SSH"} docker exec -i stride-perf-postgres-1 psql -U stride -d stride -qAt -v ON_ERROR_STOP=1; }
if [ "${1:-spread}" = one ]; then sizes=1 stock=100; else sizes=5 stock=20; fi

colorway=$(psql "select colorway_id from skus where is_active group by 1 having count(*) >= 5 order by 1 limit 1")
total=$(psql "select coalesce(sale_price, price) from colorways where id = '$colorway'")
skus=$(psql "select string_agg(id::text, ',') from (select id from skus where colorway_id = '$colorway' and is_active order by id limit $sizes) s")
# Đóng đợt của lượt trước, mỗi lượt một đợt mới nên khách nào cũng được mua lại
psql "update drops set opens_at = least(opens_at, now() - interval '2 minutes'), ends_at = now() - interval '1 minute' where ends_at > now()"
psql "update skus set stock = case when id = any(string_to_array('$skus', ',')::uuid[]) then $stock else 0 end where colorway_id = '$colorway'"
drop=$(psql "insert into drops (id, colorway_id, opens_at, ends_at) values (gen_random_uuid(), '$colorway', now(), now() + interval '1 hour') returning id")
buyers=$(mktemp -d)
psql "select json_agg(json_build_object('userId', user_id, 'addressId', id)) from (select a.user_id, a.id from addresses a join users u on u.id = a.user_id where u.email like 'perf-%' and u.role = 'CUSTOMER' order by u.email limit 1000) b" >"$buyers/buyers.json"

secret=$(sed -n 's/^  JWT_SECRET: //p' ../../../infra/perf/drop.compose.yaml)
if [ -n "${TARGET_IP:-}" ]; then
  target=(-e API_URL=https://web:8443 -e TARGET_IP="$TARGET_IP")
else
  target=(--network stride-perf_default --cpuset-cpus "${K6_CPUS:-4-7}" -e API_URL=https://web)
fi
docker run --rm "${target[@]}" \
  -v "$here:/script:ro" -v "$(cd "$buyers" && (pwd -W 2>/dev/null || pwd)):/data:ro" \
  -e JWT_SECRET="$secret" -e DROP_ID="$drop" -e SKUS="$skus" -e TOTAL="$total" \
  -e BUYERS=/data/buyers.json grafana/k6:2.4.0 run --quiet /script/drop-k6.js
rm -r "$buyers"

echo "database: đơn | người mua | tồn còn lại"
psql "select count(*), count(distinct user_id), (select sum(stock) from skus where colorway_id = '$colorway') from orders where drop_id = '$drop'"
