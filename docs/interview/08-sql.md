# 8. Viết SQL tay

> Vòng phỏng vấn hay cho đề "viết câu truy vấn" trên giấy hoặc màn hình chia sẻ. Học bằng dữ liệu thật của STRIDE: các câu có ✅ **đã chạy thử** trên bảng `catalog.category` (77 danh mục seed), kết quả ghi kèm.
> Lesson: G0.17 Lý thuyết CSDL · G4.04 SQL · [← Bản đồ](README.md)

Chạy thử ở máy (sau khi `docker compose -f deploy/compose.yaml up -d` và chạy API một lần để Flyway tạo bảng):

```bash
docker exec -it stride-postgres-1 psql -U stride -d stride
```

## 1. Thứ tự thực thi của một câu SELECT  ·  📖

`FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT/OFFSET`

Từ đó suy ra các câu hay hỏi:
- **`WHERE` và `HAVING`:** `WHERE` lọc **dòng** trước khi gom nhóm; `HAVING` lọc **nhóm** sau khi gom. Không dùng được hàm gộp (`COUNT`, `SUM`) trong `WHERE`.
- Bí danh đặt ở `SELECT` không dùng được trong `WHERE` (chưa tồn tại lúc đó), nhưng dùng được trong `ORDER BY` (PostgreSQL).

## 2. JOIN

### Đếm số danh mục con của mỗi danh mục gốc  ·  ✅ M1
```sql
SELECT p.name, COUNT(c.id) AS children
FROM catalog.category p
LEFT JOIN catalog.category c ON c.parent_id = p.id
WHERE p.parent_id IS NULL
GROUP BY p.id, p.name, p.sort_order
ORDER BY p.sort_order;
```
Kết quả: Nam 4 · Nữ 4 · Trẻ em 3 · Thể thao 8 · Các nhãn hiệu 4 · Outlet 3.

Điểm hay bị hỏi:
- **Self-join**: một bảng join với chính nó (cha ↔ con), cần bí danh `p`, `c`.
- `LEFT JOIN` + **`COUNT(c.id)`** chứ không `COUNT(*)`: danh mục không có con vẫn có 1 dòng (các cột của `c` là NULL), `COUNT(*)` sẽ đếm thành 1, `COUNT(c.id)` bỏ qua NULL nên ra 0.
- **Điều kiện đặt ở `ON` hay `WHERE` với `LEFT JOIN`:** điều kiện trên bảng bên phải mà đặt ở `WHERE` (ví dụ `WHERE c.visible`) sẽ loại luôn các dòng NULL → `LEFT JOIN` âm thầm thành `INNER JOIN`. Muốn giữ cha không có con thì đặt ở `ON`: `LEFT JOIN … ON c.parent_id = p.id AND c.visible`.

### Các loại JOIN  ·  📖
| JOIN | Trả về |
|---|---|
| `INNER` | Chỉ cặp khớp ở cả hai bên |
| `LEFT` | Mọi dòng bên trái; bên phải NULL nếu không khớp |
| `FULL` | Mọi dòng của cả hai bên |
| `CROSS` | Tích Descartes (mọi cặp) |
| Semi-join (`EXISTS`) | Dòng bên trái **có** ít nhất một dòng khớp, không nhân bản |
| Anti-join (`NOT EXISTS`) | Dòng bên trái **không có** dòng khớp |

## 3. Cái bẫy `NOT IN` với NULL  ·  ✅ M1

Đề: "đếm các danh mục lá (không có con)".

```sql
-- Đúng: 63
SELECT COUNT(*) FROM catalog.category c
WHERE NOT EXISTS (SELECT 1 FROM catalog.category k WHERE k.parent_id = c.id);

-- Sai: 0 (!)
SELECT COUNT(*) FROM catalog.category c
WHERE c.id NOT IN (SELECT parent_id FROM catalog.category);
```

Vì sao: danh sách con có chứa `NULL` (parent_id của 6 danh mục gốc). `x NOT IN (…, NULL)` nghĩa là `x <> … AND x <> NULL`, mà `x <> NULL` là **UNKNOWN**, nên cả biểu thức không bao giờ TRUE → không dòng nào được chọn.
**Quy tắc:** dùng `NOT EXISTS` cho anti-join; nếu dùng `NOT IN` thì phải chắc cột con `NOT NULL` (hoặc thêm `WHERE parent_id IS NOT NULL`).

## 4. GROUP BY, HAVING, hàm gộp có điều kiện

### Slug nào lặp lại nhiều lần trong cây?  ·  ✅ M1
```sql
SELECT slug, COUNT(*)
FROM catalog.category
GROUP BY slug
HAVING COUNT(*) > 1
ORDER BY COUNT(*) DESC, slug
LIMIT 5;
```
Kết quả: `bong-da`, `bong-ro`, `chay-bo`, `giay`, `golf` mỗi cái 3 lần. Không vi phạm luật: slug chỉ cần duy nhất **giữa các anh em** (`UNIQUE (parent_id, slug)`), không duy nhất toàn bảng. Đây cũng là dạng đề "tìm bản ghi trùng".

### Nhiều số đếm trong một lần quét  ·  ✅ M1
```sql
SELECT COUNT(*)                                   AS total,       -- 77
       COUNT(*) FILTER (WHERE parent_id IS NULL)  AS roots,       -- 6
       COUNT(parent_id)                           AS with_parent  -- 71
FROM catalog.category;
```
- `COUNT(*)` đếm dòng; `COUNT(cot)` bỏ qua NULL; `COUNT(DISTINCT cot)` đếm giá trị khác nhau.
- `FILTER (WHERE …)` (PostgreSQL) hoặc `SUM(CASE WHEN … THEN 1 ELSE 0 END)` (mọi DB): đếm nhiều điều kiện trong **một** lần quét bảng. ⏳ M2 dùng cho **facet** trang danh sách (số sản phẩm theo size, màu, khoảng giá).

## 5. Window function

### Top N mỗi nhóm: 2 danh mục con đầu tiên của mỗi danh mục gốc  ·  ✅ M1
```sql
SELECT root, name
FROM (
    SELECT p.name AS root, c.name, p.sort_order AS root_order,
           ROW_NUMBER() OVER (PARTITION BY c.parent_id ORDER BY c.sort_order, c.name) AS rn
    FROM catalog.category c
    JOIN catalog.category p ON p.id = c.parent_id
    WHERE p.parent_id IS NULL
) t
WHERE rn <= 2
ORDER BY root_order, rn;
```
Kết quả: Nam → Mới ra mắt, Giày · Thể thao → Chạy bộ, Bóng đá · …

- Window function tính trên một "cửa sổ" dòng **mà không gộp dòng** (khác `GROUP BY`).
- Không lọc được `rn` ngay trong `WHERE` (window tính sau `WHERE`) → bọc subquery/CTE.
- Dạng đề gặp nhiều nhất: "3 sản phẩm bán chạy nhất mỗi danh mục" (⏳ M4 khi có `ordering.order_line`).

### `ROW_NUMBER`, `RANK`, `DENSE_RANK`  ·  📖
Giá `[500, 400, 400, 300]`:

| Hàm | Kết quả | Dùng khi |
|---|---|---|
| `ROW_NUMBER()` | 1, 2, 3, 4 | Cần đúng N dòng |
| `RANK()` | 1, 2, 2, 4 | Đồng hạng, bỏ số |
| `DENSE_RANK()` | 1, 2, 2, 3 | "Giá cao thứ 2" = mọi sản phẩm có `DENSE_RANK = 2` |

### Tổng lũy kế, so với dòng trước  ·  ⏳ M4
```sql
-- Doanh thu theo ngày và lũy kế trong tháng (bảng ordering.customer_order có ở M4)
SELECT day,
       revenue,
       SUM(revenue) OVER (ORDER BY day)                AS running_total,
       revenue - LAG(revenue) OVER (ORDER BY day)       AS change_vs_prev_day
FROM (
    SELECT date_trunc('day', placed_at) AS day, SUM(total_vnd) AS revenue
    FROM ordering.customer_order
    WHERE placed_at >= '2026-12-01' AND placed_at < '2027-01-01'   -- khoảng, không bọc cột trong hàm
    GROUP BY 1
) d
ORDER BY day;
```

## 6. CTE và đệ quy

### Đường dẫn breadcrumb của một danh mục  ·  ✅ M1
```sql
WITH RECURSIVE up AS (
    SELECT id, parent_id, name, 1 AS lvl
    FROM catalog.category
    WHERE id = '4758700d-b1db-517b-898d-0f6a702c6ac5'      -- Thể thao / Chạy bộ
    UNION ALL
    SELECT p.id, p.parent_id, p.name, up.lvl + 1
    FROM catalog.category p
    JOIN up ON p.id = up.parent_id
)
SELECT name FROM up ORDER BY lvl DESC;                       -- Thể thao, Chạy bộ
```
- Phần neo (anchor) + phần đệ quy nối bằng `UNION ALL`; dừng khi phần đệ quy không ra dòng nào.
- **Khi nào đệ quy đáng dùng** (nối với câu chuyện S2): đi theo **một nhánh** của cây lớn (tổ tiên của 1 nút, cấp dưới của 1 nhân viên). Còn cần **cả cây nhỏ** như menu thì một SELECT phẳng + ghép trong code đơn giản hơn.
- Cây có thể có vòng → thêm giới hạn độ sâu (`WHERE lvl < 10`) hoặc mệnh đề `CYCLE` (PostgreSQL 14+).

## 7. Câu hỏi ngắn hay gặp  ·  📖

| Câu hỏi | Ý trả lời |
|---|---|
| `UNION` và `UNION ALL` | `UNION` bỏ dòng trùng (tốn thêm bước sắp xếp/hash); không cần bỏ trùng thì luôn `UNION ALL` |
| `DELETE`, `TRUNCATE`, `DROP` | Xóa dòng có điều kiện (ghi log từng dòng, kích hoạt trigger) · xóa hết dòng rất nhanh · xóa cả bảng |
| `IN` và `EXISTS` | Với PostgreSQL hiện đại planner thường biến cả hai thành semi-join; khác biệt quan trọng thật là **bẫy NULL của `NOT IN`** (§3) |
| Subquery tương quan | Chạy lại theo từng dòng ngoài; thường viết lại được bằng JOIN hoặc window |
| `DISTINCT` để "sửa" dòng bị nhân bản | Dấu hiệu JOIN sai (thiếu điều kiện, join 1-n rồi đếm); sửa JOIN chứ đừng che bằng `DISTINCT` |
| Phân trang trang thứ 500 chậm | `OFFSET` phải đọc rồi bỏ; dùng keyset ([04](04-database.md)) |
| Chuẩn hóa (1NF, 2NF, 3NF) | 1NF: giá trị nguyên tử · 2NF: không phụ thuộc một phần khóa · 3NF: không phụ thuộc bắc cầu. Read model `article_tile` của STRIDE là **phi chuẩn hóa có chủ đích** để đọc nhanh |

## 8. Luyện tập với STRIDE

Sau mỗi mốc, viết thêm câu truy vấn trên bảng mới và ghi kết quả vào file này:
- ⏳ M2: facet số sản phẩm theo size và màu của một danh mục; sản phẩm chưa có ảnh (anti-join); top 3 sản phẩm rating cao nhất mỗi danh mục.
- ⏳ M4: khách đặt hàng nhiều nhất tháng; doanh thu theo ngày và lũy kế; SKU sắp hết hàng (`on_hand - reserved < 5`).
- ⏳ M6: tỉ lệ khách quay lại mua lần 2 trong 30 ngày.
