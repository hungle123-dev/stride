#!/usr/bin/env bash
# Quét lỗ hổng image bằng Trivy (INF-27). Dùng ở job `image` của PR và ở job `publish` trước khi
# đẩy lên GHCR; chỉ chạy trên Linux x64 (máy CI):
#   bash infra/ci/trivy-scan.sh <image>...
# Chặn lỗ hổng HIGH, CRITICAL đã có bản vá. Lỗ hổng chưa có bản vá thì sửa image cũng không hết,
# chặn chỉ làm đỏ CI; Trivy vẫn liệt kê chúng trong log.
set -euo pipefail

TRIVY_VERSION=0.77.0
# Từ trivy_0.77.0_checksums.txt của bản phát hành; đổi phiên bản thì đổi cả dòng này
TRIVY_SHA256=c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6

dir=$(mktemp -d)
archive="trivy_${TRIVY_VERSION}_Linux-64bit.tar.gz"
curl -sSfL -o "$dir/$archive" "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/${archive}"
# File trên trang phát hành bị thay sau khi ghim thì dừng ở đây, không chạy bản lạ
(cd "$dir" && echo "${TRIVY_SHA256}  ${archive}" | sha256sum --check --strict)
tar -xzf "$dir/$archive" -C "$dir" trivy

for image in "$@"; do
  "$dir/trivy" image --no-progress --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed \
    --exit-code 1 "$image"
done
