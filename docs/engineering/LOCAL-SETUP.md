# Chạy STRIDE ở máy

## Cần cài
| Công cụ | Phiên bản | Ghi chú |
|---|---|---|
| JDK | 25 trở lên | Không cần cài Maven: dùng `./mvnw` (Maven Wrapper) |
| Node.js | 22 trở lên (CI dùng 24 LTS) | |
| Docker Desktop | bản mới | PostgreSQL chạy trong container; Testcontainers cũng cần Docker |

## Chạy từng phần (khi đang code)

```bash
# 1. Database
cp deploy/.env.example deploy/.env      # một lần; đổi mật khẩu nếu muốn
docker compose -f deploy/compose.yaml up -d

# 2. API: http://localhost:8080  ·  Swagger UI: http://localhost:8080/swagger-ui.html
cd backend
export DB_PASSWORD=<POSTGRES_PASSWORD trong deploy/.env>   # PowerShell: $env:DB_PASSWORD = "..."
./mvnw spring-boot:run

# 3. Web: http://localhost:3000 (Next.js tự chuyển /api sang :8080)
cd frontend
npm install
npm run dev
```

## Chạy cả hệ thống giống production (qua Nginx)

```bash
docker compose -f deploy/compose.yaml --profile full up -d --build
# http://localhost:8000          → Next.js
# http://localhost:8000/api/...  → Spring Boot
```

## Kiểm tra trước khi tạo PR

| Lệnh | Làm gì |
|---|---|
| `cd backend && ./mvnw verify` | Format (Spotless), Checkstyle (bộ luật G5.05: tên, độ dài, độ phức tạp, lỗi dễ mắc; cấm Lombok ở lõi), unit test, ArchUnit, Spring Modulith, integration test với PostgreSQL thật (Testcontainers), coverage domain ≥ 90% (khi có domain) |
| `cd backend && ./mvnw spotless:apply` | Tự format code Java |
| `cd frontend && npm run format:check && npm run lint && npm run typecheck && npm run build` | Prettier, ESLint (gồm luật phụ thuộc), TypeScript, build production. Tự format: `npm run format` |
| `cd frontend && npm run api:types` | Sinh lại `src/shared/api/schema.d.ts` từ `docs/api/openapi.yaml`; chạy sau mỗi lần sửa spec rồi commit cả hai. CI báo đỏ nếu quên |
| `npx --yes @stoplight/spectral-cli@6.17.1 lint docs/api/openapi.yaml --ruleset docs/api/.spectral.yaml --fail-severity=warn` | Lint spec API theo [API-GUIDELINES §10](../api/API-GUIDELINES.md#10-hợp-đồng-openapi-và-kiểm-tra-tự-động) (chạy ở gốc repo). Kiểm thay đổi phá vỡ chỉ chạy trong CI |

Báo cáo sau khi chạy `verify`:
- Coverage: `backend/target/site/jacoco/index.html`
- Sơ đồ module do Spring Modulith sinh: `backend/target/spring-modulith-docs/`

## Biến môi trường

| Biến | Mặc định | Dùng ở |
|---|---|---|
| `DB_URL`, `DB_USERNAME` | `jdbc:postgresql://localhost:5432/stride`, `stride` | API |
| `DB_PASSWORD` | **không có**: thiếu thì API từ chối khởi động (secret không có mặc định, G6.03) | API |
| `POSTGRES_PASSWORD` | **không có**: đặt trong `deploy/.env` (chép từ `deploy/.env.example`) | Compose |
| `API_DOCS_ENABLED` | `true` | API: đặt `false` ở production |
| `API_INTERNAL_URL` | `http://localhost:8080` | Web: địa chỉ API mà server Next.js gọi tới |

## Lỗi thường gặp
- **Integration test báo không tìm thấy Docker**: mở Docker Desktop và chờ đến khi nó báo "Engine running".
- **`./mvnw verify` fail ở Spotless**: chạy `./mvnw spotless:apply` rồi commit lại.
- **Menu trống ở web**: API chưa chạy hoặc `API_INTERNAL_URL` sai. Trang vẫn hiển thị, chỉ thiếu menu (đây là chủ đích, NFR-04).
