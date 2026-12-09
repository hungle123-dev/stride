# CLAUDE.md: STRIDE

STRIDE là website thương mại điện tử (lấy cảm hứng từ adidas.com.vn) làm portfolio backend Java. Mục tiêu là **vừa làm vừa học** để tự tin đi phỏng vấn. Mọi quyết định phải bám theo bộ bài học ở `D:\LearningSE\Lessons` (đường dẫn tương đối từ repo: `../LearningSE/Lessons`, mục lục ở `README.md` của thư mục đó).

## Quy tắc số 1: bám theo Lessons và chỉ ra bài đã áp dụng

- Trước mỗi lựa chọn thiết kế, code, test hay hạ tầng: **đọc bài liên quan**, làm theo cách bài dạy, không theo thói quen riêng. Tra phần "Sai lầm hay gặp" của bài trước khi chốt.
- **Mỗi lần làm xong**, câu trả lời phải có mục **"Kiến thức Lessons đã áp dụng"**, ghi mã bài, mục và áp dụng vào chỗ nào. Ví dụ:
  - `G3.07 §4.4`: use case là class cụ thể, không tạo interface → `CategoryQueryService`
  - `G5.01 §6.2`: tên test là câu camelCase → `treeReturnsMainMenuInOrder`
- Mô tả PR cũng có mục này. Docs ghi mã bài cạnh quyết định (ví dụ `(G6.03)`).
- Lessons chưa nói tới thì nói rõ là "ngoài Lessons" và giải thích vì sao vẫn cần.
- **YAGNI (G3.01):** chỉ làm phạm vi của mốc hiện tại trong [ROADMAP](docs/roadmap/ROADMAP.md). Thứ có vẻ cần cho sau này thì nhắc một dòng, không làm trước. Người dùng đang học dần, ví dụ CD chưa học nên CD để tới M5.

## Lệnh

| Việc | Lệnh |
|---|---|
| Kiểm tra backend (chạy giống CI) | `cd backend && ./mvnw verify`: Spotless, Checkstyle, unit, ArchUnit, Modulith, Testcontainers, JaCoCo |
| Tự format Java | `cd backend && ./mvnw spotless:apply` |
| Kiểm tra frontend | `cd frontend && npm run format:check && npm run lint && npm run typecheck && npm run build` |
| Sinh kiểu TS từ spec (sau mỗi lần sửa `openapi.yaml`) | `cd frontend && npm run api:types` |
| Lint spec API | `npx --yes @stoplight/spectral-cli@6.17.1 lint docs/api/openapi.yaml --ruleset docs/api/.spectral.yaml --fail-severity=warn` |
| Database cho dev | `docker compose -f deploy/compose.yaml up -d` (cần `deploy/.env`, chép từ `.env.example`) |
| Cả hệ thống qua Nginx | `docker compose -f deploy/compose.yaml --profile full up -d --build` → http://localhost:8000 (Swagger UI: `/docs/`) |

Integration test cần Docker Desktop đang chạy. Chi tiết: [LOCAL-SETUP](docs/engineering/LOCAL-SETUP.md).

## Kiến trúc (đọc trước khi viết code)

- Modular monolith (Spring Modulith), DDD + hexagonal: [CODE-STRUCTURE](docs/architecture/CODE-STRUCTURE.md) (backend), [FRONTEND-STRUCTURE](docs/architecture/FRONTEND-STRUCTURE.md) (Next.js).
- `domain` và `application` là Java thuần: không Spring, không JPA, không Lombok. ArchUnit và Checkstyle kiểm tra.
- Use case là class cụ thể trong `application.service`. Port ra (`port.out`) luôn là interface.
- Đọc qua read model SQL (CQRS), không đi qua aggregate.
- Lỗi trả về là RFC 9457 Problem Details có `code` và `traceId`: [API-GUIDELINES](docs/api/API-GUIDELINES.md).
- **API-first từ M2:** viết `docs/api/openapi.yaml` trước, code sau, có contract test ([ADR-0006](docs/architecture/adr/0006-api-first-nextjs.md)).
- Thuật ngữ theo [GLOSSARY](docs/product/GLOSSARY.md). Mỗi tính năng phải có ID trong SRS (`NAV-03`, `PLP-01`…).
- Tiền là `long` VND ([ADR-0007](docs/architecture/adr/0007-money-as-long-vnd.md)). Thời gian: use case nhận `Clock` qua inject, domain nhận `Instant now` qua tham số.

## Test

- Tên test là câu camelCase, không có dấu gạch dưới (Checkstyle `MethodName`).
- AssertJ, mỗi test kiểm một hành vi.
- Dùng PostgreSQL thật qua Testcontainers, không dùng H2.
- Domain line coverage ≥ 90% (JaCoCo).

## Git và PR

- `main` được ruleset `protect-main` bảo vệ: mọi thay đổi đi qua nhánh và PR, chỉ squash merge. Ba check bắt buộc là `Backend build & verify (JDK 25)`, `Frontend lint, typecheck & build` và `API spec lint & breaking changes`. Đổi `name:` của job thì phải sửa ruleset cùng lúc.
- Commit và tiêu đề PR theo Conventional Commits, viết bằng tiếng Anh. Quy trình: [CONTRIBUTING](CONTRIBUTING.md).
- **Không** thêm `Co-Authored-By: Claude` hay "Generated with Claude Code" vào commit và PR.
- Chỉ commit, push, merge khi người dùng yêu cầu.
- Trước khi push thay đổi Dockerfile hay file build: build từ đúng nội dung trong git (`git archive`), vì máy Windows che mất lỗi như thư mục rỗng hay quyền chạy của file.

## Docs

- Docs viết tiếng Việt, code và comment viết tiếng Anh. Docs là Markdown trong repo, file `.md` xuống dòng kiểu LF.
- Đổi code thì đổi docs liên quan trong cùng PR: ROADMAP, ADR, CODE-STRUCTURE, và `docs/interview/` khi có ví dụ mới cho câu hỏi phỏng vấn.
- Không đưa tài liệu người dùng chia sẻ (bài mock interview, link…) vào docs, trừ khi được yêu cầu.
- Không đọc, không in nội dung `deploy/.env` hay bất kỳ file secret nào.
