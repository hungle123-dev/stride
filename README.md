# STRIDE — E-commerce thời trang thể thao

> Cửa hàng trực tuyến giày, quần áo, phụ kiện thể thao cho thị trường Việt Nam, lấy cảm hứng từ trải nghiệm adidas.com.vn.
> Backend **Java 25 + Spring Boot 4**, kiến trúc **DDD + Hexagonal (Ports & Adapters) + Clean Architecture**, dạng **modular monolith**.

**Trạng thái:** ✅ M0 thiết kế · 🚧 **M1 — khung chạy được**: trình duyệt → Nginx → Next.js → Spring Boot → PostgreSQL, menu danh mục thật, chạy local bằng Docker Compose; CI tách theo backend/frontend. Xem [ROADMAP](docs/roadmap/ROADMAP.md).

## Vì sao có dự án này
1. **Sản phẩm:** mua đúng size, chắc chắn còn hàng, COD/VNPay, đổi trả 30 ngày.
2. **Kỹ thuật:** hai cam kết đo được: **0 đơn bán vượt tồn kho** khi 2.000 người tranh 200 đôi, và **0 đơn trùng** khi khách bấm lại hoặc mạng chập chờn.
3. **Portfolio:** mỗi mốc áp dụng một nhóm kiến thức kỹ thuật phần mềm và để lại **bằng chứng kiểm chứng được** (test, ADR, biểu đồ load test, dashboard, postmortem).

## Tài liệu

| Bạn muốn… | Đọc |
|---|---|
| Hiểu sản phẩm, người dùng, phạm vi | [PRD](docs/product/PRD.md) |
| Biết chính xác hệ thống phải làm gì | [SRS](docs/product/SRS.md) · [Glossary](docs/product/GLOSSARY.md) |
| Hiểu kiến trúc, công nghệ | [Architecture](docs/architecture/ARCHITECTURE.md) · [Tech stack](docs/architecture/TECH-STACK.md) · [Code structure BE](docs/architecture/CODE-STRUCTURE.md) · [FE](docs/architecture/FRONTEND-STRUCTURE.md) · [Domain model](docs/architecture/DOMAIN-MODEL.md) · [ADR](docs/architecture/adr/README.md) |
| Gọi API | [API guidelines](docs/api/API-GUIDELINES.md) |
| Viết code, viết test | [Coding standards](docs/engineering/CODING-STANDARDS.md) · [Testing strategy](docs/engineering/TESTING-STRATEGY.md) · [CONTRIBUTING](CONTRIBUTING.md) |
| Biết làm gì tiếp, học được gì | [Roadmap](docs/roadmap/ROADMAP.md) |

Mục lục đầy đủ: [docs/README.md](docs/README.md).

## Kiến trúc trong một hình

```
                 Nginx (TLS, /  → Next.js SSR, /api → Spring Boot)
             ┌──────────── Driving adapters ─────────────┐
 Browser ──► │ REST (Next.js SSR gọi vào)  Admin REST    │   (M10+) AI agent / MCP server
             └──────────────┬────────────────────────────┘          │
                            ▼                                         ▼
 ┌─────────────────────── STRIDE (modular monolith) ─────────────────────────┐
 │  catalog │ inventory │ promotion │ shopping │ ordering │ payment │ customer … │
 │  mỗi module: adapter ──► application ──► domain (phụ thuộc hướng vào trong); chỉ lộ ra package api │
 └──────────────┬──────────────────────────┬──────────────────────┬─────────┘
                ▼                          ▼                      ▼
          PostgreSQL (schema/module)   Redis (cache)       VNPay · GHN · Email
```

## Công nghệ
| Lớp | Lựa chọn |
|---|---|
| Ngôn ngữ / Framework | Java 25 LTS, Spring Boot 4.x, Spring Modulith, Maven Wrapper |
| Dữ liệu | PostgreSQL 18, Flyway, Spring Data JPA (ghi aggregate), `JdbcClient` (read model, giữ tồn kho) |
| Cache / tìm kiếm | Redis (M2); PostgreSQL full-text + `unaccent` + `pg_trgm` (M2) → OpenSearch (M8) |
| Bất đồng bộ | Spring Modulith events + event publication registry (outbox) → RabbitMQ (M6) |
| Kiểm thử | JUnit 5, AssertJ, Mockito, Testcontainers, ArchUnit, PIT, k6 |
| Vận hành | Docker Compose, GitHub Actions, OpenTelemetry, Prometheus, Grafana, Loki |
| Frontend | Next.js (App Router, SSR/ISR) + TypeScript + Tailwind CSS + shadcn/ui, làm song song từ M1 |
| Edge | Nginx: TLS, định tuyến `/` ↔ `/api/`, nén, rate limit; load balancer ở M8 |
| Lombok | Chỉ ở `adapter`/`config`; cấm ở `domain`/`application` |

Chi tiết và lý do từng lựa chọn: [TECH-STACK.md](docs/architecture/TECH-STACK.md).

## Chạy thử
Chi tiết: [LOCAL-SETUP.md](docs/engineering/LOCAL-SETUP.md).
```bash
docker compose -f deploy/compose.yaml up -d      # PostgreSQL + Swagger UI http://localhost:8081/docs/ (--profile full: cả hệ thống sau Nginx)
cd backend && ./mvnw verify                      # build + unit + integration + ArchUnit
./mvnw spring-boot:run                           # API: http://localhost:8080
cd ../frontend && npm install && npm run dev     # web: http://localhost:3000 (proxy /api → :8080)
```

## Cấu trúc repo
```
.
├── README.md · CONTRIBUTING.md
├── docs/                      tài liệu (product, architecture, api, engineering, roadmap)
├── backend/                   Spring Boot modular monolith
│   └── src/main/java/com/stride/{sharedkernel,platform,catalog,inventory,promotion,shopping,ordering,payment,customer,…}
├── frontend/                  Next.js storefront (+ admin từ M2)
├── load-tests/                k6 scripts (M4, M8)
├── deploy/                    compose.yaml, nginx/, (M8) k8s, terraform
└── .github/workflows/         CI/CD
```

## Lưu ý pháp lý
STRIDE là dự án học tập và portfolio, **không liên kết với adidas**. Không dùng tên, logo, hình ảnh hay nội dung của adidas.
