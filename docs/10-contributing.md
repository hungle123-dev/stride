# 10. Đóng góp và quy trình làm việc

| Trạng thái | Cập nhật | Bài học |
|---|---|---|
| Đã duyệt | 2026-12-22 | G1.01 → G1.03, G1.08, G1.10, G10.04 |

## 1. Cách làm việc

Dự án do **một người** làm, có Claude hỗ trợ. Cách chia việc đang dùng: **phương án B (cân bằng)**.

| Loại việc | Ai làm | Ví dụ |
|---|---|---|
| Cấu hình, công cụ, CI, Docker | 🤖 Claude viết, bạn đọc hiểu và review | INF-01, INF-06 |
| Giao diện lặp lại, CRUD quản trị, seed | 🤖 Claude viết, bạn review | WEB-04, INF-09 |
| **Luật nghiệp vụ cốt lõi** | 🧑 **Bạn tự code.** Claude chỉ gợi ý khi bạn hỏi, và review PR | Lọc sản phẩm, đặt hàng, tồn kho, trạng thái đơn, xác thực |
| Backlog, acceptance criteria, tài liệu | Claude soạn, bạn duyệt và chốt | |

**Ngoại lệ ở M0** (chốt ngày 2026-12-22): Claude viết toàn bộ M0, kể cả INF-03 và INF-04, và tự squash merge từng PR khi CI xanh. Bạn đọc hiểu và review lại các PR đó trước khi bắt đầu M1; chỗ nào cần sửa thì mở issue. Từ M1 quay lại phương án B như bảng trên.

Quy tắc khi dùng AI (bài G10.04):
- Không gộp code mà mình **không giải thích được từng dòng**.
- Với story 🧑: tự viết trước, sau đó mới hỏi AI để so sánh. Không hỏi "viết giúp hàm này".
- Code do AI viết vẫn phải qua đủ CI và checklist review như code tự viết.

Muốn đổi phương án thì sửa bảng này và ghi vào lịch sử thay đổi của [PRD](01-prd.md#13-lịch-sử-thay-đổi).

## 2. Git

**Mô hình nhánh: trunk-based.** `main` luôn chạy được. Mỗi story một nhánh ngắn, sống ≤ 3 ngày.

| | Quy ước | Ví dụ |
|---|---|---|
| Tên nhánh | `<loại>/<ID>-<mô-tả-ngắn>` | `feat/ORD-02-tru-kho-nguyen-tu` |
| Commit | [Conventional Commits](https://www.conventionalcommits.org/) | `feat(order): trừ kho có điều kiện khi đặt hàng (ORD-02)` |
| Loại | `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `perf` | |
| Gộp | **Squash merge** qua PR; tiêu đề PR là commit message cuối cùng | |
| Phiên bản | SemVer, gắn tag khi xong mốc: M4 → `v1.0.0` | |

`main` được bảo vệ bằng ruleset: bắt buộc PR, bắt buộc CI xanh, cấm force push.

## 3. Quy ước code

- TypeScript `strict`. Không dùng `any`; nếu bắt buộc phải dùng thì ghi comment lý do.
- Tên file và thư mục `kebab-case` **ở mọi nơi**, kể cả component React (`product-card.tsx` export `ProductCard`). Lý do: Windows và macOS không phân biệt hoa thường trong tên file, còn Linux (CI) thì có; một quy tắc duy nhất thì không phải nhớ ngoại lệ.
- Tên hàm và biến `camelCase`; tên type, class và component `PascalCase`; hằng `UPPER_SNAKE_CASE`.
- Mỗi tầng tuân theo [quy tắc phụ thuộc](03-architecture.md#31-quy-tắc-phụ-thuộc).
- Lỗi nghiệp vụ: `throw new AppError('OUT_OF_STOCK', 409, …)`. Không `throw` chuỗi; không trả `null` để báo lỗi.
- Hàm trong `models/` là **hàm thuần**: không đọc thời gian, không sinh số ngẫu nhiên bên trong, mà nhận qua tham số.
- Comment giải thích **vì sao**, không giải thích **làm gì**.
- Định dạng code bằng Prettier, lint bằng oxlint. Cả hai chạy trên CI.

### 3.1. Công cụ giữ quy ước

| Công cụ | Kiểm tra | Chạy ở |
|---|---|---|
| TypeScript `strict` | Kiểu, `any` ngầm, truy cập mảng có thể `undefined` | `pnpm typecheck`, CI |
| oxlint | `no-explicit-any`, `no-console`, `eqeqeq`, import vòng, rule React | `pnpm lint`, pre-commit, CI |
| Prettier | Định dạng | Lưu file (VS Code), pre-commit, CI (`pnpm format:check`) |
| dependency-cruiser | Quy tắc phụ thuộc giữa các tầng ([03, mục 3.1](03-architecture.md#31-quy-tắc-phụ-thuộc)) | `pnpm boundaries`, CI |
| ls-lint | Tên file `kebab-case`; hậu tố tầng nằm đúng thư mục | `pnpm boundaries`, pre-commit, CI |
| lefthook | Chạy Prettier, oxlint, ls-lint trên file đã stage trước mỗi commit | `git commit` |
| Kiểm tra tiêu đề PR | Tiêu đề theo Conventional Commits (vì squash merge, tiêu đề PR là commit trên `main`) | CI |
| `CLAUDE.md` | Cho Claude biết cấu trúc, quy tắc tầng, quy ước đặt tên | Mỗi phiên Claude Code |

Công cụ không bắt được logic đặt sai tầng (ví dụ luật nghiệp vụ trong controller). Phần đó vẫn do checklist review ở mục 5.

## 4. Pull request

Mẫu PR ở `.github/pull_request_template.md`. Một PR tốt:
- Làm **một** story, diff dưới 400 dòng (không tính migration và lockfile).
- Mô tả: **vì sao** thay đổi, **cách** kiểm chứng, ảnh chụp màn hình nếu có giao diện.
- Có quyết định kiến trúc mới thì thêm ADR trong cùng PR.

Làm một mình thì vẫn mở PR và **tự review sau ít nhất vài giờ** (đọc lại với con mắt mới), hoặc nhờ Claude review.

## 5. Checklist review

**Đúng**
- [ ] Mọi acceptance criteria có test; test thất bại nếu xoá dòng code chính
- [ ] Đã xử lý trường hợp biên: rỗng, 0, tối đa, trùng lặp, đồng thời
- [ ] Transaction bao đúng phạm vi: không thiếu (dữ liệu nửa vời), không thừa (gọi mạng trong transaction)

**Rõ**
- [ ] Đọc tên hàm là hiểu nó làm gì; không có hàm quá ~40 dòng
- [ ] Không có code chết, `console.log`, TODO không gắn issue

**An toàn**
- [ ] [Checklist bảo mật](06-security.md#7-checklist-cho-mỗi-pr)

**Bền**
- [ ] Tài liệu (API, database, SRS) khớp với code
- [ ] Migration chạy được trên database đang có dữ liệu

## 6. Tài liệu là một phần của code

- Tài liệu nằm trong `docs/` và được sửa trong cùng PR với code.
- PRD và SRS có số phiên bản và lịch sử thay đổi. ADR đã chấp nhận thì **không sửa nội dung**: muốn đổi quyết định thì viết ADR mới, và đánh dấu ADR cũ là "Thay thế bởi ADR-XXXX".
