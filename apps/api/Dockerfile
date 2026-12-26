# syntax=docker/dockerfile:1
# Image của API và worker (INF-24, ADR-0014). Build từ gốc repo:
#   docker build -f apps/api/Dockerfile -t stride-api .
# Một image cho cả hai tiến trình: mặc định chạy API, worker thì đổi lệnh thành
# `node dist/worker.js`; `prisma migrate deploy` chạy bằng chính image này trước mỗi lần deploy.
# Seed production (INF-26) cũng chạy trong image: `node dist-seed/prisma/seed.js`, không cần tsx.

# Cùng bản Node với .nvmrc và CI. Bản slim (Debian) thay vì alpine: schema engine của Prisma
# và argon2 có bản dựng sẵn cho glibc, không phải biên dịch lại.
ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-bookworm-slim AS base
# Prisma dò phiên bản OpenSSL lúc cài để tải đúng bản schema engine; thiếu thì nó đoán sai
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# pnpm đúng phiên bản ghi ở `packageManager` của package.json gốc
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# `prepare` cài git hook (lefthook) cho máy dev; trong image không có git cũng không có lefthook
RUN npm pkg delete scripts.prepare
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY e2e/package.json e2e/
# `postinstall` của api chạy `prisma generate`, cần schema và config ngay lúc cài
COPY apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma

FROM base AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter api
COPY tsconfig.base.json ./
COPY apps/api/tsconfig.json apps/api/tsconfig.build.json apps/api/tsconfig.seed.json apps/api/
COPY apps/api/src apps/api/src
RUN pnpm --filter api build

# Chỉ dependency production: không có TypeScript, Vitest, Stryker, Testcontainers
FROM base AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --prod --filter api \
  && rm -rf apps/api/src

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
# Schema engine của Prisma (migrate deploy) cần OpenSSL. `upgrade`: lấy bản vá bảo mật mới hơn
# image gốc, để qua cổng quét lỗ hổng (INF-27). npm, corepack, yarn chỉ dùng lúc build; lỗ hổng
# của chúng (tar, cross-spawn…) không có lý do gì nằm trong image chạy.
RUN apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
WORKDIR /repo/apps/api
# File thuộc root, tiến trình chạy bằng user `node`: code trong image không tự sửa được chính nó
COPY --from=prod-deps /repo /repo
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/dist-seed ./dist-seed
USER node
EXPOSE 3000
# API: /healthz, không đụng database (08-operations mục 5). Worker không có HTTP, nên đặt
# HEALTHCHECK_URL=http://127.0.0.1:9465/metrics (cổng metrics của worker). Image slim không có
# curl, nên dùng fetch của Node.
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(process.env.HEALTHCHECK_URL ?? 'http://127.0.0.1:' + (process.env.PORT ?? 3000) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--import", "./dist/tracing.js", "dist/server.js"]
