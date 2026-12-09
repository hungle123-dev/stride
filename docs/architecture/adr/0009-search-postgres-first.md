# ADR-0009: Tìm kiếm bằng PostgreSQL trước, OpenSearch sau

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: SRCH-02/04/05, PLP-08/09, NFR-01

## Bối cảnh
3.000 sellable unit (~400 Article). Cần: không phân biệt dấu, gợi ý theo tiền tố, facet count.

## Các phương án
| Phương án | Nhược |
|---|---|
| **PostgreSQL**: `unaccent` + `tsvector` + `pg_trgm`; facet bằng `GROUP BY` trên read model `article_tile` | Fuzzy/synonym hạn chế; facet tốn kém khi dữ liệu lớn |
| OpenSearch ngay | Thêm hạ tầng, phải đồng bộ index |
| Trie trong bộ nhớ cho autocomplete | Phải tự đồng bộ giữa các instance |

## Quyết định
M2: PostgreSQL qua port `ProductSearch` (catalog `port.out`). Autocomplete: bảng `search_suggestion` + `pg_trgm`; đổi cách cài đặt chỉ là thay adapter của port. M8: thêm `OpenSearchProductSearchAdapter`, dựng lại index từ integration event `ProductPublished`/`ArticlePriceChanged`.

## Hệ quả
(+) Không thêm hạ tầng ở MVP; đổi công cụ tìm kiếm = đổi adapter. (−) Phải viết lại truy vấn facet khi chuyển.

## Xem lại khi
p95 tìm kiếm > 200 ms, hoặc cần SRCH-05 (fuzzy, synonym), hoặc SRCH-08 (semantic → kết hợp với vector search, M10).
