# ADR-0004: Giữ tồn kho bằng UPDATE có điều kiện, nguyên tử

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: NFR-03, US-05, BR-19, REL-03

## Bối cảnh
Release: 2.000 người tranh 200 đôi của **cùng một SKU** → tranh chấp cực cao trên một dòng. Yêu cầu: 0 bán vượt, p95 đặt hàng < 800 ms.

## Các phương án
| Phương án | Ưu | Nhược dưới tranh chấp cao |
|---|---|---|
| Đọc → kiểm → ghi, không khóa | Dễ viết | **Bán vượt** (lost update) |
| Optimistic lock (`@Version`) + retry | Chuẩn JPA | Đa số request bị xung đột → retry dồn dập, p99 tăng vọt |
| Pessimistic `SELECT … FOR UPDATE` | Đúng | Các request xếp hàng chờ khóa; giữ khóa suốt transaction checkout |
| **`UPDATE … SET reserved = reserved + q WHERE sku = ? AND on_hand - reserved >= q`** | Một câu lệnh, khóa dòng rất ngắn, không retry | Luật nằm ở hai nơi (domain + SQL) |
| Redis `DECRBY` + Lua | Rất nhanh | Thêm một nguồn sự thật, phải đồng bộ với DB |

## Quyết định
`StockItem` trong domain giữ luật và có test unit đầy đủ. Adapter `StockItemRepositoryAdapter.tryReserve(...)` thực thi bằng UPDATE có điều kiện. Số dòng bị ảnh hưởng = 0 → `InsufficientStockException`. Sắp xếp các SKU theo thứ tự cố định trước khi reserve nhiều SKU, để tránh deadlock.

## Hệ quả
- (+) Đúng dưới mọi mức đồng thời; không cần retry.
- (−) Trùng lặp luật domain ↔ SQL → bù bằng **contract test**: cùng một bộ ca test chạy trên `StockItem` (unit) và trên adapter (Testcontainers).
- M4 sẽ có **benchmark so sánh** 3 cách (optimistic, pessimistic, conditional) bằng k6 → bằng chứng cho portfolio.

## Xem lại khi
Release cần > 5.000 rps trên một SKU → hàng đợi ảo + Redis ở M8.
