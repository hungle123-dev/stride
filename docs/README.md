# Tài liệu STRIDE

> Mỗi tài liệu trả lời **một câu hỏi**. Đọc theo thứ tự nếu mới tham gia dự án.

| # | Tài liệu | Trả lời câu hỏi | Chủ sở hữu | Cập nhật khi |
|---|---|---|---|---|
| 1 | [product/PRD.md](product/PRD.md) | Vì sao làm, cho ai, phạm vi từng bản | Product/BA | Đổi phạm vi |
| 2 | [product/SRS.md](product/SRS.md) | Hệ thống phải làm **chính xác** gì (ID, AC, luật, NFR) | BA | Mỗi story mới / thay đổi luật |
| 3 | [product/GLOSSARY.md](product/GLOSSARY.md) | Gọi tên mọi thứ thế nào (ubiquitous language) | BA + Dev | Có khái niệm mới |
| 4 | [product/BA-REVIEW.md](product/BA-REVIEW.md) | SRS đã đủ chưa; các câu hỏi mở đã chốt thế nào | BA | Mỗi lần rà soát |
| 5 | [architecture/ARCHITECTURE.md](architecture/ARCHITECTURE.md) | Hệ thống được chia và vận hành thế nào (arc42 + C4) | Tech lead | Đổi cấu trúc lớn |
| 6 | [architecture/TECH-STACK.md](architecture/TECH-STACK.md) | Dùng công nghệ gì, vì sao (Lombok, JPA, Nginx…) | Tech lead | Thêm/bỏ công nghệ |
| 7 | [architecture/CODE-STRUCTURE.md](architecture/CODE-STRUCTURE.md) | Code đặt ở đâu, phụ thuộc theo hướng nào (**chuẩn bắt buộc**) | Tech lead | Qua ADR |
| 8 | [architecture/DOMAIN-MODEL.md](architecture/DOMAIN-MODEL.md) | Aggregate, bất biến, trạng thái, sự kiện | Dev | Đổi luật domain |
| 9 | [architecture/adr/](architecture/adr/README.md) | Vì sao chọn cách này mà không chọn cách khác | Tech lead | Quyết định khó đảo ngược |
| 10 | [api/API-GUIDELINES.md](api/API-GUIDELINES.md) | Quy ước REST, lỗi, phân trang, idempotency | Dev | Đổi quy ước |
| 11 | [engineering/CODING-STANDARDS.md](engineering/CODING-STANDARDS.md) | Viết code trong một file thế nào | Dev | Đồng thuận mới |
| 12 | [engineering/TESTING-STRATEGY.md](engineering/TESTING-STRATEGY.md) | Test gì, ở tầng nào, ngưỡng nào | Dev/QA | Đổi cổng chất lượng |
| 13 | [roadmap/ROADMAP.md](roadmap/ROADMAP.md) | Làm gì tiếp; mỗi mốc áp dụng kiến thức gì, chứng minh gì | Bạn | Mỗi mốc |
| 13b | [roadmap/BACKLOG.md](roadmap/BACKLOG.md) | Mỗi mốc gồm những story nào, lớn bao nhiêu (story point) | Bạn | Planning đầu mốc, khi story xong |
| 14 | [engineering/LOCAL-SETUP.md](engineering/LOCAL-SETUP.md) | Chạy dự án ở máy, kiểm tra trước khi tạo PR | Dev | Đổi cách chạy |
| 15 | [architecture/FRONTEND-STRUCTURE.md](architecture/FRONTEND-STRUCTURE.md) | Cấu trúc thư mục, luật phụ thuộc, đặt tên của Next.js | Dev | Thêm tính năng mới |
| 16 | [interview/README.md](interview/README.md) | Bản đồ phỏng vấn: câu hỏi hay gặp → code STRIDE → mốc | Dev | Sau mỗi mốc |
| — | [../CONTRIBUTING.md](../CONTRIBUTING.md) | Quy trình nhánh, commit, PR, Definition of Done | Dev | — |

## Sẽ thêm khi tới mốc (không tạo trước, tránh tài liệu rỗng)
| Tài liệu | Mốc |
|---|---|
| `engineering/TEST-PLAN-M4.md` + báo cáo benchmark | M4 |
| `operations/DEPLOYMENT.md`, `operations/ENVIRONMENTS.md` (khi bắt đầu CD) | M5 |
| `operations/OBSERVABILITY.md`, `operations/SLO.md`, `operations/runbooks/` | M6 |
| `security/THREAT-MODEL.md` | M7 |
| `operations/postmortems/` | M9 |
| `ai/EVALS.md`, `ai/PROMPTS.md` | M10 |

## Quy ước viết tài liệu
- Markdown + Mermaid (GitHub hiển thị được). Tiếng Việt; thuật ngữ kỹ thuật giữ tiếng Anh khi không có từ thay thế phổ biến.
- Mọi yêu cầu có ID; mọi quyết định lớn có ADR; tài liệu được cập nhật **trong cùng PR** với code thay đổi nó (DoD mục 4).
- Tài liệu là "living docs": sai so với code là bug, sửa như bug.
