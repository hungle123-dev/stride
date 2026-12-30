# 01. Mua sắm: xem, lọc, tìm, giỏ hàng

Phần này khách dùng nhiều nhất và gần như chỉ đọc. Hai câu hỏi chính: trả lời đúng, và trả lời nhanh khi nhiều người cùng hỏi.

Mã: [modules/catalog/](../../apps/api/src/modules/catalog/), [modules/cart/](../../apps/api/src/modules/cart/).

## 1. Mô hình hàng hoá

```
Product      "Giày chạy Pegasus"        tên, mô tả, danh mục, giới tính
└─ Colorway  "Đen / Trắng"              mã style, giá, giá sale, ảnh
   └─ SKU    size 42                    tồn kho
```

Giá nằm ở phối màu vì hai màu của cùng một đôi có thể sale khác nhau. Tồn kho nằm ở SKU vì thứ khách mua là một size cụ thể (ADR-0003). Tiền là số nguyên VND, không có số lẻ (ADR-0004).

## 2. Danh sách sản phẩm

`GET /products?category=giay&size=42&color=BLACK&sort=price_asc&page=2`

**Bộ lọc nằm trên URL.** Gửi link cho bạn bè hay bấm Back đều ra đúng màn hình cũ.

**Một thẻ là một phối màu** (hoặc một mẫu khi `group=product`). Câu SQL làm ba bước:

```sql
WITH ranked AS (          -- 1. lọc, đánh số thứ tự theo cách sắp
  SELECT c.id, row_number() OVER (ORDER BY …) AS position
  FROM colorways c JOIN products p ON p.id = c.product_id
  WHERE …
), page AS (              -- 2. cắt đúng một trang id
  SELECT id, position FROM ranked ORDER BY position LIMIT 24 OFFSET 24
)
SELECT …                  -- 3. chỉ lấy ảnh, giá, các màu cho 24 id đó
FROM page JOIN colorways c ON c.id = page.id …
```

Phần đắt (gom ảnh, gom các phối màu thành JSON) chỉ chạy cho 24 dòng, không chạy cho cả kho.

Mọi cách sắp đều kết thúc bằng `c.id`. Hai món cùng giá mà không có tiêu chí phân xử thì trang 2 có thể lặp lại món của trang 1.

**Lọc theo size** nghĩa là size đó **còn hàng**, không chỉ "có làm size đó".

**Số bên cạnh mỗi ô lọc (facets).** Mỗi nhóm đếm khi bỏ qua bộ lọc của chính nó. Đang chọn màu Đen thì nhóm màu vẫn hiện Trắng (12), để khách chọn thêm.

## 3. Tìm kiếm

Khách gõ `giay chay den`. Cần ra giày chạy màu đen dù họ không gõ dấu.

- Mỗi phối màu có cột `search_text`: tên mẫu, màu, mã style, danh mục, danh mục cha, giới tính, đã bỏ dấu.
- **Trigger** trong database tính cột này. Đổi tên sản phẩm hay danh mục thì trigger tính lại. Code ứng dụng không phải nhớ.
- Từ nào gõ cũng phải có, và so **từ đầu từ**: `LIKE '% ao%'` để "áo" không ra "cổ c**ao**".

## 4. Trang chi tiết

Sản phẩm đã ẩn, hoặc không còn phối màu đang bán, trả `404`. Khách chỉ thấy **trạng thái** kho (còn, sắp hết, hết), không thấy số tồn.

## 5. Cache danh mục

Danh mục được đọc rất nhiều và đổi rất ít. Ba tầng:

```mermaid
flowchart LR
    B[Trình duyệt<br/>ETag: hỏi lại] --> N[Nginx<br/>giữ 2 giây]
    N --> R[Redis cache<br/>giữ 30 giây]
    R --> DB[(PostgreSQL)]
```

[catalog-cache.ts](../../apps/api/src/shared/infra/catalog-cache.ts) làm **cache-aside**: có thì trả, chưa có thì đọc database rồi cất.

**Xoá cache bằng số phiên bản.** Khoá là `catalog:{version}:{url}`. Nhân viên sửa giá thì `INCR catalog:v`. Mọi bản cũ thành rác ngay, không phải tìm từng khoá.

Đọc số phiên bản **trước** khi đọc database. Nếu làm ngược, một bản tính từ dữ liệu cũ có thể bị cất vào phiên bản mới.

**Chống giẫm đạp (cache stampede).** Khoá vừa hết hạn, 200 request cùng thấy trống và cùng xuống database. [shared/http/catalog-cache.ts](../../apps/api/src/shared/http/catalog-cache.ts) giữ một `Map` các khoá đang được đọc: request sau chờ kết quả của request đầu. Nginx cũng làm điều tương tự với `proxy_cache_lock`.

**Redis cache hỏng thì sao?** Đọc thẳng database. Chậm hơn nhưng vẫn chạy.

Redis này tách khỏi Redis của hàng đợi: cache được phép đuổi khoá cũ khi đầy, hàng đợi thì không được mất dữ liệu (ADR-0023).

## 6. Giỏ hàng

### 6.1. Chưa đăng nhập

Giỏ nằm trong trình duyệt, chỉ gồm `skuId` và số lượng. Muốn hiện giá thì gửi lên server tính (`previewCart`). Trình duyệt không bao giờ tự tính tiền.

### 6.2. Đã đăng nhập

**Giỏ không lưu giá.** Giá được tính lúc đọc. Đổi giá là giỏ đổi theo.

**Thêm vào giỏ không giữ hàng.** Tồn kho chỉ được kiểm, không bị trừ.

```ts
return withUserLock(userId, async (tx) => {
  … kiểm sản phẩm còn bán, không phải hàng drop, đủ tồn
  const { lines, hasLine } = await findCartLineState(cartId, skuId, tx)
  if (!hasLine && lines >= 20) throw new AppError('CART_FULL')
  await upsertCartLine(cartId, skuId, quantity, tx)
})
```

Khoá user vì luật "tối đa 20 dòng" là đếm rồi mới ghi: hai request song song sẽ cùng đếm được 19.

API là **đặt số lượng** (`PUT`), không phải "cộng thêm 1". Gửi lại do mạng chập chờn vẫn ra cùng kết quả.

### 6.3. Gộp giỏ khi đăng nhập

Giỏ tạm được gộp bằng một câu `INSERT … ON CONFLICT DO UPDATE SET quantity = GREATEST(…)`:

- Lấy số **lớn hơn**, không cộng dồn. Gộp hai lần cho cùng kết quả.
- Dòng hết hàng vẫn vào giỏ để khách thấy cảnh báo, không biến mất lặng lẽ.
- Vẫn tối đa 20 dòng, mỗi dòng 5 món.

## Tự kiểm tra

1. Vì sao cắt trang trước rồi mới lấy ảnh?
2. Đọc phiên bản cache sau khi đọc database thì lỗi xảy ra theo trình tự nào?
3. Vì sao "gộp bằng số lớn hơn" an toàn khi gửi lại, còn "cộng dồn" thì không?
