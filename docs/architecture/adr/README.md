# Architecture Decision Records

> ADR ghi lại **một quyết định khó đảo ngược** cùng bối cảnh, các phương án đã cân nhắc và hệ quả (bài [G3.10](../../../../LearningSE/Lessons/gd3-thiet-ke/10-adr-design-doc.md)). Quyết định nhỏ, dễ đổi thì không viết ADR.
> Vòng đời: `Proposed → Accepted → (Superseded by ADR-xxxx | Deprecated)`. ADR đã Accepted thì **không sửa nội dung**; muốn đổi thì viết ADR mới thay thế.
> Ngoại lệ: trước khi có dòng code đầu tiên (hết M0), các ADR còn được sửa trực tiếp sau mỗi lần rà soát, vì chưa có gì dựa trên chúng. Từ M1 trở đi áp dụng đúng luật trên.

| # | Tiêu đề | Trạng thái | Ngày |
|---|---|---|---|
| [0001](0001-modular-monolith.md) | Modular monolith với Spring Modulith | Accepted | 2026-12-09 |
| [0002](0002-hexagonal-package-structure.md) | Cấu trúc hexagonal chuẩn, lõi độc lập framework | Accepted | 2026-12-09 |
| [0003](0003-module-communication.md) | Giao tiếp giữa module: API công khai + integration event qua outbox | Accepted | 2026-12-09 |
| [0004](0004-inventory-atomic-conditional-update.md) | Giữ tồn kho bằng UPDATE có điều kiện | Accepted | 2026-12-09 |
| [0005](0005-checkout-local-transaction.md) | Checkout trong một transaction cục bộ (MVP) | Accepted | 2026-12-09 |
| [0006](0006-api-first-nextjs.md) | API-first, frontend Next.js SSR | Accepted | 2026-12-09 |
| [0007](0007-money-as-long-vnd.md) | Tiền là số nguyên VND | Accepted | 2026-12-09 |
| [0008](0008-vietnam-address-two-level.md) | Địa chỉ hành chính 2 cấp, dữ liệu có phiên bản | Accepted | 2026-12-09 |
| [0009](0009-search-postgres-first.md) | Tìm kiếm bằng PostgreSQL trước, OpenSearch sau | Accepted | 2026-12-09 |
| [0010](0010-nginx-edge-reverse-proxy.md) | Nginx làm edge reverse proxy từ bản deploy đầu tiên | Accepted | 2026-12-09 |

## Mẫu

```markdown
# ADR-XXXX: <Quyết định, dạng mệnh đề>
- Trạng thái: Proposed | Accepted | Superseded by ADR-YYYY
- Ngày: YYYY-MM-DD · Liên quan: <ID SRS / NFR>

## Bối cảnh
Sự thật và ràng buộc, không có ý kiến.

## Tiêu chí
Viết trước khi chấm điểm.

## Các phương án
| Phương án | Ưu | Nhược |

## Quyết định
Cụ thể đến mức kiểm tra được.

## Hệ quả
(+) … (−) … 

## Xem lại khi
Điều kiện đo được.
```
