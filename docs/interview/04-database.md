# 4. Database

> Lesson: G0.17 Lý thuyết CSDL · G4.04 SQL · G4.05 Index · G4.06 Transaction · G4.07 Locking · G4.08 Migration · [← Bản đồ](README.md)

### Index hoạt động thế nào? Khi nào không dùng được?  ·  ✅ M1, ⏳ M2
**Ý trả lời**
- B-tree: cây cân bằng, tìm/khoảng O(log n), dữ liệu có thứ tự → phục vụ `=`, `<`, `BETWEEN`, `ORDER BY`, `LIKE 'abc%'`.
- Index nhiều cột theo **tiền tố trái nhất**: index `(a, b)` dùng được cho `a` và `a, b`, không dùng được cho riêng `b`.
- Không dùng được khi: bọc cột trong hàm (`lower(email)` → cần expression index), `LIKE '%abc'`, độ chọn lọc thấp (planner chọn quét cả bảng), kiểu dữ liệu không khớp.
- Index làm chậm ghi và tốn chỗ: chỉ tạo khi có truy vấn cần.
- Loại khác: **GIN** (full-text, trigram, JSONB), partial index (`WHERE visible`), covering index (`INCLUDE`) để quét chỉ index.

**Trong STRIDE:** migration [V202612090001](../../backend/src/main/resources/db/migration/catalog/V202612090001__catalog_create_category.sql): unique index `(parent_id, slug) NULLS NOT DISTINCT` (PostgreSQL 15+: hai danh mục gốc cũng không được trùng slug) và index trên khóa ngoại `parent_id`. ⏳ M2: `EXPLAIN ANALYZE` trang danh sách trước/sau index, GIN cho tìm kiếm.
**Hỏi tiếp:** *Vì sao nên index khóa ngoại?* → JOIN nhanh, và xóa dòng cha không phải quét cả bảng con.

### Đọc `EXPLAIN ANALYZE`  ·  ⏳ M2
- Nhìn: `Seq Scan` / `Index Scan` / `Index Only Scan` / `Bitmap Heap Scan`; số dòng ước lượng và thực tế (lệch nhiều → thống kê cũ, chạy `ANALYZE`); thời gian thực; `Buffers`.
- Bằng chứng M2: query plan trước và sau, lưu vào `docs/`.

### N+1 query  ·  ⏳ M2
**Ý trả lời**
- Tải N cha bằng 1 câu, rồi mỗi cha tải con bằng 1 câu → N+1 câu. Hay gặp với JPA lazy loading.
- Sửa: `JOIN FETCH`, `@EntityGraph`, `@BatchSize`/`default_batch_fetch_size`, hoặc read model SQL trả thẳng DTO.
- Phát hiện: bật log SQL / đếm số câu trong test (Hibernate statistics).

**Trong STRIDE:** M1 tránh từ đầu: cây danh mục tải bằng **1** câu và ghép trong bộ nhớ ([CategoryTreeJdbcReadModel.java](../../backend/src/main/java/com/stride/catalog/adapter/out/persistence/CategoryTreeJdbcReadModel.java)). ⏳ M2: test đếm số câu SQL của trang danh sách, cố ý viết bản N+1 để so sánh (câu chuyện S6).

### Transaction và ACID  ·  ⏳ M4
- **A**tomicity (tất cả hoặc không), **C**onsistency (giữ ràng buộc), **I**solation (các transaction không thấy trạng thái dở dang của nhau, tùy mức), **D**urability (commit rồi thì không mất; WAL).
- **Trong STRIDE:** ⏳ M4 `PlaceOrderService` gói giữ tồn kho + dùng voucher + tạo đơn + idempotency key trong **một** transaction cục bộ ([ADR-0005](../architecture/adr/0005-checkout-local-transaction.md)), nhờ modular monolith dùng chung một database.

### Isolation level và các hiện tượng  ·  ⏳ M4
| Mức | Dirty read | Non-repeatable read | Phantom | Ghi chú PostgreSQL |
|---|---|---|---|---|
| Read uncommitted | có thể | có thể | có thể | PG coi như Read committed |
| **Read committed** | không | có thể | có thể | **Mặc định**; mỗi câu lệnh thấy một snapshot mới |
| Repeatable read | không | không | (chuẩn: có thể) | PG là snapshot isolation: không có phantom; ghi đè dòng đã bị transaction khác sửa → lỗi serialization, phải retry |
| Serializable | không | không | không | SSI: phát hiện xung đột → lỗi, phải retry |

- **Lost update** xảy ra ở Read committed với đọc → kiểm → ghi. Sửa bằng một trong ba cách ở mục dưới, không phải bằng cách "nâng isolation cho chắc".
- ⏳ M4: test minh họa lost update ở Read committed, rồi sửa.

### Optimistic, pessimistic hay conditional update?  ·  ⏳ M4
| Cách | Cơ chế | Hợp khi | Dưới tranh chấp cao (release sneaker) |
|---|---|---|---|
| **Optimistic** | Cột `version`; `UPDATE … WHERE id = ? AND version = ?`; 0 dòng → `OptimisticLockException` → retry | Xung đột hiếm, transaction dài (admin sửa sản phẩm) | Đa số xung đột → retry dồn dập, p99 tăng vọt |
| **Pessimistic** | `SELECT … FOR UPDATE` khóa dòng tới khi commit; `NOWAIT` / `SKIP LOCKED` / lock timeout | Xung đột thường xuyên, cần đọc rồi quyết định phức tạp | Đúng, nhưng request xếp hàng chờ khóa suốt transaction |
| **Conditional update** | `UPDATE stock SET reserved = reserved + :q WHERE sku = :sku AND on_hand - reserved >= :q`; 0 dòng → hết hàng | Luật đơn giản diễn đạt được trong `WHERE` | Một câu lệnh, khóa dòng rất ngắn, không retry |

**Trong STRIDE:**
- Đã chọn conditional update cho tồn kho ([ADR-0004](../architecture/adr/0004-inventory-atomic-conditional-update.md)); `@Version` cho màn hình admin.
- ⏳ M4 **cài cả 3 cách** sau cùng một port, chạy cùng bài k6 (100 VU tranh 1 SKU), báo cáo p50/p95/p99, số retry, số deadlock, số đơn bán vượt → câu chuyện S4.

**Hỏi tiếp:**
- *`SKIP LOCKED` dùng làm gì?* → hàng đợi công việc: nhiều worker lấy các dòng chưa bị khóa, không chờ nhau (⏳ M6 job hết hạn đơn).
- *Optimistic lock có cần khóa DB không?* → không giữ khóa lúc đọc; chỉ câu UPDATE có điều kiện `version`.

### Migration không downtime  ·  ✅ M1, ⏳ M5
- Flyway: file migration bất biến, đánh version; không sửa file đã chạy.
- Đổi cấu trúc theo **expand → migrate → contract** để bản cũ và mới chạy song song khi blue-green deploy.
- **Trong STRIDE:** [db/migration/catalog](../../backend/src/main/resources/db/migration/catalog/); `ddl-auto: validate` để Hibernate chỉ kiểm, không tự sửa schema.

### Phân trang offset và keyset  ·  ⏳ M2
- `OFFSET 10000` vẫn phải đọc và bỏ 10.000 dòng → càng về sau càng chậm.
- Keyset: `WHERE (created_at, id) < (:lastCreatedAt, :lastId) ORDER BY created_at DESC, id DESC LIMIT 48` → luôn nhanh nhờ index, nhưng không nhảy tới trang bất kỳ được.

### Vì sao index nhanh? (trả lời ở mức bản chất)  ·  📖
- Bản chất là **giảm I/O**: index chỉ chứa cột được index + con trỏ tới dòng, nên nhỏ hơn nhiều so với cả bảng và **đã sắp xếp**. Một lần đọc trang đĩa lấy được rất nhiều khóa → số trang phải đọc giảm mạnh.
- B-tree rộng (mỗi nút hàng trăm khóa) nên cây rất thấp: vài triệu dòng chỉ cần ~3–4 lần đọc trang để tới lá.
- B-tree phục vụ **cả so sánh bằng lẫn khoảng** (`<`, `BETWEEN`, `ORDER BY`): tới lá đầu tiên rồi đi dọc các lá đã liên kết. Hash index mới chỉ dùng cho `=`.
- Vì sao index nhiều cột phải theo tiền tố trái: dữ liệu sắp xếp theo `a` trước, rồi trong cùng `a` mới theo `b`. Chỉ lọc `b` thì các giá trị `b` nằm rải khắp cây → không nhảy thẳng được.

### Đánh index rồi mà vẫn chậm (hoặc chậm hơn)?  ·  ⏳ M2
| Nguyên nhân | Ví dụ | Sửa |
|---|---|---|
| Độ chọn lọc thấp | Index trên `gender`, `status` chỉ vài giá trị | Planner chọn quét cả bảng là đúng; dùng index nhiều cột hoặc partial index |
| Bọc cột trong hàm | `WHERE date(created_at) = '2026-12-09'` | Viết lại thành khoảng: `created_at >= '2026-12-09' AND created_at < '2026-12-10'`, hoặc expression index |
| `LIKE` có `%` ở đầu | `name LIKE '%chay%'` | B-tree chỉ giúp `LIKE 'chay%'`; tìm giữa chuỗi dùng GIN + `pg_trgm` (⏳ M2 tìm kiếm STRIDE) |
| Sai kiểu / ép kiểu ngầm | So `varchar` với số | Đúng kiểu tham số |
| Sai thứ tự cột trong index nhiều cột | Index `(a, b)`, lọc chỉ `b` | Đổi thứ tự theo truy vấn thật, cột lọc bằng đặt trước cột lọc khoảng |
| Thống kê cũ | Ước lượng số dòng lệch xa thực tế trong `EXPLAIN ANALYZE` | `ANALYZE` |
| Đọc lại bảng quá nhiều | Index tìm nhanh nhưng phải lấy hàng nghìn dòng từ bảng | Covering index (`INCLUDE`) để quét chỉ index |

### Quy trình tối ưu một API chậm (đừng "vô tình sửa được")  ·  ⏳ M2
1. **Đo**: thời gian API (metric/log), số câu SQL mỗi request, câu SQL chậm (`pg_stat_statements`, log slow query).
2. **Khoanh vùng**: chậm ở DB, ở vòng lặp gọi DB (N+1), ở gọi dịch vụ ngoài, hay ở serialize.
3. **Phân tích**: `EXPLAIN (ANALYZE, BUFFERS)`.
4. **Sửa** một thứ một lúc: index, viết lại query, gom query (`IN` + `Map`), phân trang, cache.
5. **Đo lại** và ghi số trước/sau. Thêm test khóa hành vi (ví dụ test đếm số câu SQL).

**Trong STRIDE:** ⏳ M2 làm đúng quy trình này cho trang danh sách sản phẩm và lưu số liệu → câu chuyện S6.
