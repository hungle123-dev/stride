# syntax=docker/dockerfile:1
# Image Nginx của Stride (INF-25, ADR-0014): bản build của web cùng cấu hình ở infra/nginx.
# Build từ gốc repo: docker build -f apps/web/Dockerfile -t stride-web .
# Chạy cần chứng chỉ Origin ở /etc/nginx/certs (origin.pem, origin.key) và container `api`.

ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# `prepare` cài git hook (lefthook) cho máy dev; trong image không có git cũng không có lefthook
RUN npm pkg delete scripts.prepare
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY e2e/package.json e2e/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter web
COPY tsconfig.base.json ./
COPY apps/web apps/web
RUN pnpm --filter web build

# Nhánh stable hiện tại của Nginx; 1.28 không còn được dựng lại với bản vá của Alpine
FROM nginx:1.31-alpine AS runtime
# Mặc định cho production; CI và máy dev đổi bằng biến môi trường
ENV SERVER_NAME=stride.huzgle.me \
    API_UPSTREAM=api:3000 \
    NGINX_ALLOW_NON_CLOUDFLARE=0 \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
# `apk upgrade`: lấy bản vá bảo mật mới hơn image gốc (busybox…), để qua cổng quét lỗ hổng (INF-27)
RUN apk upgrade --no-cache && rm /etc/nginx/conf.d/default.conf
# Mặc định 1.024 kết nối mỗi worker không đủ cho 1.000 người cùng bấm lúc mở bán (DROP-03). Mỗi kết
# nối là một file mở, mà Docker trên VPS chỉ cho 1.024: phải nâng cả hai (PERF-09)
RUN sed -i -e 's/worker_connections  *1024;/worker_connections 4096;/' \
    -e '1i worker_rlimit_nofile 8192;' /etc/nginx/nginx.conf \
  && grep -q 'worker_connections 4096;' /etc/nginx/nginx.conf \
  && grep -q '^worker_rlimit_nofile 8192;' /etc/nginx/nginx.conf
COPY infra/nginx/conf.d/ /etc/nginx/conf.d/
COPY infra/nginx/templates/ /etc/nginx/templates/
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
# Cổng 8080 chỉ nghe trong container (00-common.conf), dành cho health check
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
