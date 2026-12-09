# syntax=docker/dockerfile:1
ARG NODE_VERSION=24

# ---- 1. dependencies: rebuilt only when package-lock.json changes ----
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- 2. build ----
FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- 3. runtime: standalone output only (no node_modules of the build), non-root ----
FROM node:${NODE_VERSION}-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S stride && adduser -S stride -G stride
COPY --from=build --chown=stride:stride /app/.next/standalone ./
COPY --from=build --chown=stride:stride /app/.next/static ./.next/static
COPY --from=build --chown=stride:stride /app/public ./public
USER stride
EXPOSE 3000
CMD ["node", "server.js"]
