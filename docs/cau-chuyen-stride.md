# Một tuần ở Stride

Tài liệu này kể một tuần của cửa hàng đồ thể thao Stride: từ lúc chưa có đôi giày nào, tới lúc 1.000 người tranh nhau 100 đôi. Đọc từ đầu tới cuối là đi qua đủ **50 use case** của hệ thống, cùng code và lý do đằng sau.

Mỗi use case đi theo một nhịp:

1. **Chuyện:** ai làm gì.
2. **Luồng:** dữ liệu đi qua đâu.
3. **Code:** đoạn quan trọng nhất, lấy từ mã nguồn (dấu `…` là chỗ lược).
4. **Vì sao:** nếu làm cách khác thì hỏng ở đâu.

## Mục lục

| Chương | Nội dung | Use case |
|---|---|---|
| [0](#0-trước-khi-mở-cửa) | Hệ thống gồm những gì, đọc code thế nào | |
| [1](#1-thứ-hai-dựng-cửa-hàng) | Dựng cửa hàng | 01 → 06 |
| [2](#2-thứ-ba-minh-dạo-hàng) | Dạo hàng, khi chưa có tài khoản | 07 → 10 |
| [3](#3-minh-lập-tài-khoản) | Tài khoản | 11 → 17 |
| [4](#4-đôi-cuối-cùng) | Giỏ, báo giá, đặt hàng | 18 → 20 |
| [5](#5-trả-tiền) | Thanh toán và email | 21 → 25 |
| [6](#6-giao-hàng-và-những-lúc-không-suôn-sẻ) | Xử lý đơn, huỷ, hoàn tiền | 26 → 32 |
| [7](#7-sau-khi-nhận-hàng) | Yêu thích, đánh giá, trả hàng | 33 → 38 |
| [8](#8-thứ-bảy-lan-nhìn-lại-tuần) | Báo cáo và quản trị | 39 → 42 |
| [9](#9-chủ-nhật-1000-người-100-đôi) | Mở bán giới hạn | 43 → 45 |
| [10](#10-hậu-trường) | Giới hạn, cache, giám sát, sao lưu, deploy | 46 → 50 |
| [11](#11-rút-lại) | Kỹ thuật, câu chuyện tối ưu, lỗi, chỗ còn yếu | |

## Nhân vật

| Người | Vai trò | Trong chuyện |
|---|---|---|
| **Lan** | `ADMIN` | Chủ cửa hàng |
| **Phúc** | `SALES` | Đăng sản phẩm, mã giảm giá, đợt mở bán |
| **Tuấn** | `WAREHOUSE` | Kho, giao đơn, hàng trả |
| **Minh** | khách | Mọi thứ gần như suôn sẻ |
| **Hà** | khách | Gặp gần hết các trường hợp xui |

Món hàng chính: giày **Stride Runner đen, size 42**. Cả cửa hàng còn **một đôi**.

---

## 0. Trước khi mở cửa

### 0.1. Ai nói chuyện với ai

```mermaid
flowchart LR
    B[Trình duyệt<br/>React] --> CF[Cloudflare] --> N[Nginx]
    N --> A[API<br/>Express]
    A --> P[(PostgreSQL)]
    A --> C[(Redis cache)]
    A --> Q[(Redis<br/>hàng đợi, bộ đếm)]
    W[Worker] --> P
    W --> Q
    W --> M[Máy chủ thư]
    A <--> V[VNPay]
    W --> V
    B -->|tải ảnh| R2[(R2)]
    W -->|sao lưu| R2
```

| Thành phần | Nhiệm vụ | Nếu nó chết |
|---|---|---|
| Nginx | Nhận HTTPS, phục vụ file web, chuyển `/api/` vào API, giữ danh mục 2 giây | Trang tắt |
| API | Trả lời khách | Trang không dùng được |
| Worker | Gửi email, huỷ đơn quá hạn, đối soát, dọn dẹp | Khách vẫn mua được, việc nền chờ |
| PostgreSQL | Mọi dữ liệu thật | Cửa hàng dừng |
| Redis cache | Bản sao danh mục, được phép mất | Chậm hơn |
| Redis hàng đợi | Job email, bộ đếm giới hạn | Email nằm lại outbox |

API và worker là **hai tiến trình từ một bộ mã**. Lý do tách: gửi thư chậm hay treo không được kéo theo khách đang mua.

### 0.2. Một request đi qua những tầng nào

```
routes → controllers → services → repositories → PostgreSQL
             │             │
           Zod          models
```

| Tầng | Làm gì | Không làm |
|---|---|---|
| `routes` | Nối URL với middleware | Luật |
| `controllers` | Đọc request, kiểm dạng bằng Zod, gọi service, trả response | Luật |
| `services` | Luật nghiệp vụ, quyết định ranh giới transaction | Biết HTTP, chạm Prisma |
| `repositories` | Câu truy vấn có tên | Luật |
| `models` | Hàm thuần: tiền, giá, máy trạng thái | Import tầng khác |

Code chia theo **module** trong `apps/api/src/modules/`: `account`, `catalog`, `cart`, `order`, `payment`, `review`, `favorite`, `notification`, `dashboard`, `audit`. Muốn đọc một chức năng thì mở module đó, lần từ `http/` sang `services/` rồi `repositories/`.

Đường dẫn trong tài liệu này tính từ `apps/api/src/`.

### 0.3. Bảy thứ sẽ gặp suốt câu chuyện

| Thứ | Nghĩa đơn giản |
|---|---|
| **Transaction** | Một nhóm thay đổi: thành công hết, hoặc không có gì xảy ra |
| **Khoá dòng** | Ai đến sau phải đợi người trước xong rồi mới đọc |
| **UPDATE có điều kiện** | Kiểm và sửa trong cùng một câu, không ai chen vào giữa |
| **Version** | Số tăng mỗi lần sửa, để biết người dùng có đang nhìn dữ liệu cũ |
| **Idempotency** | Làm hai lần cũng như làm một lần |
| **Outbox** | Ghi "cần làm việc này" cùng transaction, làm sau |
| `AppError` | Lỗi nghiệp vụ có mã, ví dụ `OUT_OF_STOCK` |

Hàm hay gặp nhất là `withUserLock`: mở transaction rồi khoá dòng của một khách, để hai request của **cùng khách đó** chạy lần lượt. Khách khác không phải chờ.

```ts
export function withUserLock<T>(userId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return runInTransaction(async (tx) => {
    await lockUser(userId, tx)
    return work(tx)
  })
}
```

---

## 1. Thứ Hai: dựng cửa hàng

Chưa có gì để bán. Lan phân việc, Phúc đăng hàng, Tuấn nhập kho.

### UC-01. Phân quyền nhân viên

**Chuyện.** Phúc và Tuấn tự đăng ký như khách. Lan đổi vai trò cho họ.

**Luồng.** `PATCH /admin/users/:id` đi qua ba lớp cửa: đã đăng nhập chưa, có phải nhân viên không, có quyền này không.

```ts
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!can(authOf(req).role, permission)) throw forbidden()
    next()
  }
}
```

Bảng quyền nằm ở một file duy nhất, `shared/models/role.ts`:

| Quyền | Kho | Bán hàng | Quản trị |
|---|:-:|:-:|:-:|
| Xử lý đơn, trả hàng, sửa tồn | ✓ | | ✓ |
| Xem tồn | ✓ | ✓ | ✓ |
| Sản phẩm, mã giảm giá, đánh giá | | ✓ | ✓ |
| Hoàn tiền, báo cáo, nhật ký, người dùng | | | ✓ |

Luật giữ trong `modules/account/services/user-admin.service.ts`:

```ts
const losesAdmin = (role !== undefined && role !== 'ADMIN') || isLocked === true
if (current.role === 'ADMIN' && !wasLocked && losesAdmin) await assertAnotherAdmin(id, tx)
if (role !== undefined && role !== current.role) {
  if (role !== 'CUSTOMER' && current.emailVerifiedAt === null) {
    throw new AppError('FORBIDDEN', { detail: 'Tài khoản này chưa xác minh email.' })
  }
  …
```

**Vì sao.**

- **Không tự đổi chính mình:** quản trị không thể lỡ tay khoá mình ở ngoài.
- **Luôn còn một quản trị:** hai quản trị hạ quyền nhau cùng lúc, mỗi người khoá một dòng user khác nhau nên không ai phải đợi ai, và cả hai đều thấy "còn người kia". `assertAnotherAdmin` dùng một khoá **chung** (`lockAdminChanges`) để hai thao tác chạy lần lượt.
- **Chỉ trao quyền cho email đã xác minh:** gõ nhầm một chữ là trao quyền cho người lạ.
- **Quyền đọc lại từ database ở mỗi request `/admin`**, không tin vai trò ghi trong token. Hạ quyền có hiệu lực ngay.

**Xác thực hai lớp.** Lan bật thêm mã 6 số từ app xác thực (`modules/account/services/two-factor.service.ts`).

- Khoá bí mật được **mã hoá** trong database (phải đọc lại được để tính mã, nên không băm). Khoá mã hoá nằm trong `.env`.
- Mã đổi mỗi 30 giây, chấp nhận lệch một bước vì đồng hồ điện thoại không khớp hẳn.
- Mỗi mã chỉ dùng một lần: database chỉ nhận bước thời gian **lớn hơn** bước đã dùng.

```ts
where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
data: { totpLastStep: step },
```

- Kèm 8 mã dự phòng cho lúc mất điện thoại.

### UC-02. Danh mục và môn thể thao

**Chuyện.** Phúc tạo danh mục "Giày" với con là "Giày chạy", và môn "Chạy bộ".

```ts
runInTransaction(async (tx) => {
  await lockCategories(tx)
  assertParent(await findAdminCategories(tx), input.parentId)
  const row = await insertCategory(data, tx)
  …
  await recordAudit({ ...log, action: 'category.create' }, tx)
```

**Vì sao.**

- Cây chỉ có **hai cấp**. `assertParent` từ chối cha đang là con của ai đó, và từ chối biến một mục đang có con thành con.
- Luật này nói về **nhiều dòng** nên phải khoá cả bảng danh mục. Hai người sửa cùng lúc có thể tạo ra ba cấp nếu chỉ khoá từng dòng.
- Không xoá, chỉ **ẩn**: ẩn gỡ khỏi menu và bộ lọc, sản phẩm vẫn bán.
- Slug sinh từ tên lúc tạo và không đổi, để link đã gửi không chết.

### UC-03. Tạo sản phẩm, phối màu, size

**Chuyện.** Phúc đăng "Stride Runner", thêm màu Đen giá 2.000.000₫, thêm các size.

Hàng hoá có ba tầng:

```
Product      "Stride Runner"     tên, mô tả, danh mục, giới tính
└─ Colorway  "Đen", mã SR-001    giá, giá sale, ảnh
   └─ SKU    size 42             tồn kho
```

Giá ở phối màu vì hai màu có thể sale khác nhau. Tồn ở SKU vì khách mua một size cụ thể. Tiền là **số nguyên VND**, không có số lẻ để khỏi sai số làm tròn.

```ts
if (product.isActive) throw fieldError('isActive', 'Thêm phối màu rồi mới hiển thị được.')
```

Muốn bật hiển thị phải có ít nhất một phối màu đang bật, **có ảnh và có size** (`assertSellable`). Khách không bao giờ thấy một trang trống.

Sửa sản phẩm dùng **khoá lạc quan**: form gửi lại `version` đã đọc.

```ts
if (!(await lockProductById(id, tx))) throw notFound('sản phẩm')
const current = await getAdminProduct(id, tx)
assertVersion(current.version, version)
```

Phúc mở form lúc 9:00, người khác lưu lúc 9:05, Phúc bấm lưu lúc 9:10: nhận `409 VERSION_CONFLICT` thay vì đè mất thay đổi của người kia.

Trùng slug thì thêm đuôi ngẫu nhiên và thử lại. Trùng mã style hay size thì database chặn bằng `UNIQUE`, service dịch thành `STYLE_CODE_TAKEN`, `SIZE_TAKEN`. **Không** tra trước rồi mới ghi, vì giữa hai bước người khác có thể chen vào.

Size mới có tồn bằng 0. Tồn chỉ đổi qua màn tồn kho, để mọi thay đổi có dấu vết.

### UC-04. Tải ảnh sản phẩm

Ảnh **không đi qua API**.

```mermaid
sequenceDiagram
    participant W as Web
    participant A as API
    participant R as R2
    W->>A: xin chỗ tải (loại file, dung lượng)
    A-->>W: uploadUrl đã ký + publicUrl
    W->>R: PUT file
    W->>A: lưu publicUrl vào phối màu
```

```ts
const key = `products/${randomUUID()}.${EXTENSIONS[contentType]}`
const uploadUrl = await presignUpload(IMAGE_STORAGE, { key, contentType, size })
```

**Vì sao.** Máy chủ nhỏ không phải giữ file trong bộ nhớ hay đĩa. Chữ ký chỉ cho đúng loại và cỡ đã khai, tên file ngẫu nhiên nên không ghi đè được ảnh khác. Chưa cấu hình R2 thì nút tải bị ẩn, vẫn dán URL được.

### UC-05. Xem và nhập tồn kho

**Chuyện.** Tuấn nhập size 42 màu Đen: 1 đôi.

Màn tồn kho hiện ba số:

| Số | Cột | Nghĩa |
|---|---|---|
| Bán được | `stock` | Khách còn mua được |
| Chờ giao | `reserved` | Đã đặt, chưa xuất kho |
| Trên kệ | `stock + reserved` | Đếm được bằng tay |

Tách hai cột vì câu hỏi "trong kho phải có mấy đôi?" và "còn bán được mấy đôi?" có đáp án khác nhau.

```ts
const current = await lockSkuStockById(skuId, tx)
…
if (current.version !== input.version) {
  throw new AppError('VERSION_CONFLICT', {
    detail: `Tồn kho vừa thay đổi, hiện còn ${current.stock}. Hãy kiểm tra rồi nhập lại.`,
    …
  })
}
await markStockChanges({ reason: 'STAFF_SET', actorId }, tx)
const written = await updateStock(skuId, input.stock, tx)
```

**Cảnh đua.** Tuấn đang gõ số "5" thì Minh mua một đôi. Không có `version`, Tuấn ghi 5 và đôi vừa bán biến mất khỏi sổ. Có `version`, Tuấn được báo số mới để nhập lại.

**Sổ kho.** `markStockChanges` chỉ ghi "vì sao, ai" vào một biến của transaction. Một **trigger** trong database chép mọi thay đổi vào bảng `stock_movements`. Code không tự ghi sổ nên không thể quên, và tổng các thay đổi luôn bằng tồn hiện tại.

### UC-06. Tạo mã giảm giá

**Chuyện.** Phúc tạo `CHAY10`: giảm 10%, 100 lượt, mỗi khách một lần, hết hạn cuối tháng.

| Giới hạn | Nghĩa |
|---|---|
| % giảm | 1 → 90, chỉ giảm tiền hàng, không giảm phí giao |
| `max_uses` | Tổng số lượt |
| `per_user_limit` | Lượt mỗi khách, để trống là không giới hạn |
| Hạn, bật/tắt | |

Sửa được %, lượt, hạn; không đổi được chữ của mã và không xoá, vì đơn cũ còn tham chiếu. Lúc khách dùng thì xem [UC-19](#uc-19-báo-giá-và-dùng-mã) và [UC-20](#uc-20-đặt-hàng).

**Nhật ký.** Mọi thao tác ghi ở chương này đều gọi `recordAudit` **trong cùng transaction**: ai, việc gì, trước và sau. Rollback thì không có dòng nhật ký ma, và lưu mà không đổi gì thì không ghi.

---

## 2. Thứ Ba: Minh dạo hàng

19:30, Minh mở trang trên điện thoại. Chưa có tài khoản.

### UC-07. Xem danh sách, lọc, sắp xếp

**Chuyện.** Minh chọn Giày chạy, size 42, màu đen, giá tăng dần.

```
GET /products?category=giay-chay&size=42&color=BLACK&sort=price_asc&page=1
```

Bộ lọc nằm **trên URL**: gửi link cho bạn hay bấm Back đều ra đúng màn hình.

```ts
const [total, rows] = await Promise.all([
  countProducts(filters),
  findProductCards(filters, { sort, soldSince }, pageWindow({ page, limit })),
])
```

Câu SQL chạy theo ba bước:

```sql
WITH ranked AS (          -- 1. lọc, đánh số theo cách sắp
  SELECT c.id, row_number() OVER (ORDER BY …) AS position
  FROM colorways c JOIN products p ON p.id = c.product_id
  WHERE …
), page AS (              -- 2. cắt đúng một trang id
  SELECT id, position FROM ranked ORDER BY position LIMIT 24 OFFSET 0
)
SELECT …                  -- 3. chỉ lấy ảnh, giá, các màu cho 24 id đó
FROM page JOIN colorways c ON c.id = page.id …
```

**Vì sao.**

- Phần đắt (gom ảnh, gom màu) chỉ chạy cho 24 dòng.
- Mọi cách sắp đều kết thúc bằng `c.id`. Không có tiêu chí phân xử thì hai món cùng giá có thể hiện ở cả trang 1 lẫn trang 2.
- Lọc size nghĩa là size đó **còn hàng**, không chỉ "có làm size đó".
- Sắp "bán chạy" tính từ đơn đã giao trong 30 ngày.

**Con số cạnh mỗi ô lọc** (facets): mỗi nhóm đếm khi **bỏ qua bộ lọc của chính nó**. Đang chọn màu Đen thì nhóm màu vẫn hiện "Trắng (12)", để Minh chọn thêm được.

### UC-08. Tìm kiếm

**Chuyện.** Minh gõ `giay chay den`, không dấu.

Mỗi phối màu có cột `search_text` gom sẵn: tên mẫu, màu, mã style, danh mục, danh mục cha, giới tính, tất cả đã bỏ dấu.

- **Trigger** tính cột này, nên đổi tên sản phẩm hay danh mục thì tự cập nhật.
- Từ nào gõ cũng phải có.
- So **từ đầu từ**: `LIKE '% ao%'`, để gõ "áo" không ra "cổ c**ao**".

**Vì sao không dùng công cụ tìm kiếm riêng.** Vài nghìn phối màu thì PostgreSQL đủ. Thêm một hệ thống nữa là thêm một chỗ phải đồng bộ và một thứ có thể chết. Đổi lại: chưa chịu được lỗi gõ sai.

### UC-09. Xem chi tiết sản phẩm

```ts
const product = await findActiveProductBySlug(slug, now)
if (product === null || product.colorways.length === 0) {
  throw notFound('sản phẩm')
}
const path = categoryPath(await findAllCategories(), product.categoryId)
```

- Sản phẩm đã ẩn trả `404`, như chưa từng có.
- Khách chỉ thấy **còn / sắp hết / hết**, không thấy số tồn. Số tồn thật là thông tin cho đối thủ.
- Gợi ý "phối cùng" là một request riêng, để phần chính hiện trước.

Minh thấy size 42: **sắp hết**.

### UC-10. Bỏ vào giỏ khi chưa đăng nhập

Giỏ tạm nằm trong trình duyệt, chỉ gồm `skuId` và số lượng. Muốn hiện giá thì gửi lên server tính (`previewCart`):

```ts
for (const { skuId, quantity } of items) {
  const sku = skus.get(skuId)
  if (sku === undefined) missing.push(skuId)
  else rows.push({ quantity, sku })
}
return { ...toCart(rows), missing }
```

**Vì sao trình duyệt không tự tính.** Giá có thể đã đổi từ lúc bỏ giỏ, và dữ liệu trong trình duyệt ai cũng sửa được. Một công thức, một nơi tính.

---

## 3. Minh lập tài khoản

Muốn mua thì phải có tài khoản. Chương này trả lời ba câu: bạn là ai, bạn còn là bạn không, và bạn được làm gì.

### Hai loại token, đọc trước khi vào

| | Access token | Refresh token |
|---|---|---|
| Là gì | JWT có chữ ký | Chuỗi ngẫu nhiên, database giữ bản băm |
| Sống | 15 phút | 7 ngày, gia hạn mỗi lần dùng, tối đa 30 ngày |
| Ở đâu | Bộ nhớ của trang | Cookie `HttpOnly`, `Secure`, `SameSite=Strict` |
| Thu hồi được | Không | Được |

Access token kiểm bằng chữ ký nên không tốn truy vấn, đổi lại không thu hồi được, nên phải ngắn hạn. Refresh token bù vào đó. JavaScript không đọc được cookie `HttpOnly`, nên lỗ XSS không lấy được refresh token. Access token đi bằng header `Authorization`, trang khác không lợi dụng được (chống CSRF).

### UC-11. Đăng ký và xác minh email

```ts
await guardAttempt(`register:${clientKey(client.ip)}`, now, REGISTER_RATE_LIMIT)
if ((await findUserByEmail(input.email)) !== null) {
  throw fieldError('email', EMAIL_TAKEN.detail, EMAIL_TAKEN.code)
}
const passwordHash = await hashPassword(input.password)
const create = () =>
  runInTransaction(async (db) => {
    const data = { email: input.email, fullName: input.fullName, passwordHash }
    const user = await insertUser(data, db)
    await queueEmailVerification(user.id, now, db)
    return startSession({ user, client, now, db })
  })
return uniqueConflict(create, { email: EMAIL_TAKEN })
```

Đọc từ trên xuống:

1. Mỗi IP tối đa 20 lần đăng ký một giờ.
2. Tra email **trước** khi băm mật khẩu, khỏi tốn công vô ích.
3. Một transaction: tạo user, ghi "cần gửi link xác minh", mở phiên. Đăng ký xong là đăng nhập luôn.
4. Hai người đăng ký cùng email lọt qua bước 2: `UNIQUE` chặn người sau.

Vai trò luôn là `CUSTOMER`: không có đường nào đưa `role` từ request vào.

**Băm mật khẩu bằng argon2id** (19 MiB, 2 vòng). Chậm có chủ đích: lộ database thì dò rất tốn. Mặt trái: mỗi lần băm ăn trọn một nhân CPU, nên số lượt băm chạy cùng lúc bị giới hạn, hàng chờ 32, quá thì `503`.

**Link xác minh.** Worker sinh token ngay trước khi gửi, database chỉ giữ bản băm, link sống 24 giờ. Token nằm sau dấu `#` nên trình duyệt không gửi lên server và nó không vào log. Gõ nhầm email thì sửa được khi chưa xác minh: hỏi mật khẩu, huỷ link cũ, gửi link mới.

### UC-12. Đăng nhập

```ts
await guardAttempt(`login-ip:${clientKey(client.ip)}`, now, LOGIN_IP_RATE_LIMIT)
await guardAttempt(pairAttemptKey(input.email, client.ip), now)
await guardAttempt(emailAttemptKey(input.email), now, LOGIN_EMAIL_RATE_LIMIT)
const user = await findUserByEmail(input.email)
const passwordOk = await verifyPassword(
  user?.passwordHash ?? (await getDummyHash()),
  input.password,
)
if (user === null || !passwordOk) throw invalidCredentials()
await assertSecondFactor(user.id, input.code, now)
await clearLoginAttempts(input.email, client.ip)
return withUserLock(user.id, async (db) => {
  const current = await findUserById(user.id, db)
  if (current?.passwordHash !== user.passwordHash) throw invalidCredentials()
  return startSession({ user: current, client, now, db })
})
```

| Kỹ thuật | Chống cái gì |
|---|---|
| Đếm **trước** khi làm việc đắt | Gửi hàng trăm request song song |
| Cặp email + IP: 5 lần / 15 phút | Dò mật khẩu, mà người lạ không khoá được tài khoản của bạn |
| Email: 100 lần / giờ | Dò từ nhiều máy |
| IP: 100 lần / 15 phút | Một máy thử nhiều email |
| `dummyHash` khi email lạ | Đo thời gian phản hồi để biết email nào đã đăng ký |
| Một câu lỗi chung | Cùng lý do |
| Đọc lại dưới khoá | Mật khẩu vừa bị đổi mà phiên vẫn mở bằng mật khẩu cũ |

IPv6 được gộp theo `/64`, vì một thuê bao có cả dải địa chỉ.

### UC-13. Giữ phiên và đăng xuất

Sau 15 phút access token hết hạn. Web gọi `/auth/refresh`: token cũ bị thu hồi, token mới được cấp, cùng một **family** (một lần đăng nhập).

```
token 1 (đã thu hồi) → token 2 (đã thu hồi) → token 3 (đang sống)
```

**Bẫy bắt trộm.** Ai đó gửi lại token 1. Nghĩa là có hai bên đang giữ token của một phiên, không biết ai thật. Huỷ cả family, cả hai phải đăng nhập lại. Thiết bị khác không bị ảnh hưởng.

**Ân hạn 20 giây.** Minh mở hai tab, cả hai làm mới cùng lúc: tab chậm gửi token vừa bị thay. Đó không phải trộm.

```ts
const active = await revokeIfActive({ id: token.id }, now, tx)
if (!active && !(justReplaced(token, now) && (await hasActiveToken(token.familyId, tx))))
  return null
const next = await issueSession(token.user, token, client, now, tx)
if (active) await updateReplacedBy(token.id, next.refreshTokenId, tx)
```

Điều kiện "family còn token sống" quan trọng: đã đăng xuất thì không còn ân hạn. Toàn bộ chạy trong khoá user, đăng xuất cũng vậy, nên không token nào đang xoay dở sống sót sau đăng xuất.

### UC-14. Quên mật khẩu

```ts
if ((await countAttempt(`forgot:${email.toLowerCase()}`, now)) !== null) return
const user = await findUserByEmail(email)
if (user === null) return
```

Cả ba đường đều trả **cùng một câu**: quá giới hạn, email lạ, hay gửi thật. Không ai dò được email nào có tài khoản, và không ai dội thư vào hộp người khác.

Link sống 30 phút, dùng một lần: khoá user, kiểm lại, đánh dấu đã dùng, rồi mới đổi mật khẩu. Đổi xong:

- thu hồi **mọi** phiên;
- coi email đã xác minh (Minh vừa đọc được thư);
- gửi thư báo "mật khẩu vừa đổi";
- xoá bộ đếm đăng nhập, để người vừa bị khoá vào được.

### UC-15. Hồ sơ, mật khẩu, thiết bị, xoá tài khoản

- **Đổi mật khẩu** cần mật khẩu hiện tại, có giới hạn lần thử, và đăng xuất các máy khác.
- **Thiết bị** thực chất là các family còn sống. Minh đăng xuất một máy hoặc mọi máy khác.

```ts
await withUserLock(userId, (tx) =>
  revokeUserTokens({ userId, familyId: { not: currentId } }, now, tx),
)
```

- **Xoá tài khoản.** Hỏi lại mật khẩu. Từ chối nếu còn đơn đang chạy, yêu cầu trả đang mở hay tiền chờ hoàn (`ACCOUNT_IN_USE`). Nhân viên không tự xoá được.

Không xoá dòng user mà **ẩn danh** nó: xoá địa chỉ, giỏ, yêu thích, phiên, link; giữ đơn hàng vì là chứng từ mua bán.

### UC-16. Gộp giỏ tạm vào tài khoản

Minh đã có 1 đôi trong giỏ tạm. Đăng nhập xong, web gửi giỏ tạm lên. Nhỡ mạng rớt sau khi server đã gộp, web gửi lại: **cộng dồn** sẽ thành 2 đôi.

```sql
INSERT INTO cart_items (cart_id, sku_id, quantity, …)
SELECT … FROM numbered
WHERE in_cart
  OR nth <= 20 - (SELECT count(*) FROM cart_items WHERE cart_id = …)
ON CONFLICT (cart_id, sku_id) DO UPDATE
  SET quantity = GREATEST(cart_items.quantity, EXCLUDED.quantity), updated_at = now()
```

- Lấy số **lớn hơn**, nên gộp bao nhiêu lần cũng ra một kết quả.
- Vẫn tối đa 20 dòng, mỗi dòng 5 món.
- Dòng hết hàng vẫn vào giỏ để Minh thấy cảnh báo, không biến mất lặng lẽ.

### UC-17. Sổ địa chỉ

```ts
return withUserLock(userId, async (tx) => {
  const count = await countOwnedAddresses(userId, tx)
  if (count >= MAX_ADDRESSES) { … }
  const { isDefault: wantsDefault, ...fields } = input
  const isDefault = count === 0 || wantsDefault === true
  if (isDefault) await revokeDefaultAddress(userId, tx)
  return insertAddress({ ...fields, userId, isDefault }, tx)
})
```

- Tối đa 10 địa chỉ. Luật kiểu "đếm rồi ghi" **phải** có khoá, nếu không hai request cùng đếm được 9.
- Địa chỉ đầu tiên luôn là mặc định. Xoá mặc định thì địa chỉ mới nhất lên thay.
- Mọi truy vấn lọc theo cả `userId`, nên đoán id của người khác chỉ nhận `404`.

---

## 4. Đôi cuối cùng

20:10. Kho còn **một đôi** size 42. Minh và Hà cùng có nó trong giỏ.

### UC-18. Xem, sửa giỏ

**Giỏ không lưu giá và không giữ hàng.** Giá tính lúc đọc. Thêm vào giỏ chỉ kiểm tồn, không trừ.

```ts
return withUserLock(userId, async (tx) => {
  const sku = await findSkuForCart(skuId, now, tx)
  if (sku === null) throw notFound('sản phẩm')
  if (!sku.isActive) { … 'ITEM_UNAVAILABLE' }
  if (sku.dropOnly) throw new AppError('DROP_ONLY', …)
  if (quantity > sku.stock) { … 'INSUFFICIENT_STOCK' }
  const cartId = await upsertCart(userId, tx)
  const { lines, hasLine } = await findCartLineState(cartId, skuId, tx)
  if (!hasLine && lines >= MAX_CART_LINES) { … 'CART_FULL' }
  await upsertCartLine(cartId, skuId, quantity, tx)
  return getCart(userId, now, tx)
})
```

API là **đặt số lượng** (`PUT`), không phải "cộng thêm 1". Gửi lại do mạng chập chờn vẫn ra cùng kết quả.

**Vì sao không giữ hàng khi bỏ giỏ.** Bỏ giỏ không tốn gì; giữ hàng lúc đó thì một người có thể làm cả kho "hết" mà không mua.

### UC-19. Báo giá và dùng mã

Minh chọn giao tiêu chuẩn (miễn phí; giao nhanh 40.000₫) và gõ `CHAY10`.

```ts
export async function priceCheckout({ userId, input, now }: Checkout, db?: Db) {
  const rows = await findCartLines(userId, now, db)
  assertOrderable(rows)
  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, { fees: SHIPPING_FEES, method: input.shippingMethod })
  const promoCode = input.promoCode ?? null
  const percent =
    promoCode === null ? 0 : await getPromoPercent({ code: promoCode, userId, now }, db)
  const payable = discountedTotals(totals, percent)
  …
}
```

`modules/order/services/checkout.service.ts`. Điều đáng nhớ nhất: **báo giá và đặt hàng gọi chung hàm này**, nên số khách thấy và số ghi vào đơn không thể tính theo hai cách. Báo giá không ghi gì, không giữ hàng, không trừ lượt mã.

2.000.000₫ giảm 10% còn **1.800.000₫**.

**Chống dò mã.** Ai đó có thể thử hàng nghìn mã. Mỗi khách chỉ được 30 lần tra trong 15 phút:

```ts
await guardPromoLookup(checkout.userId, checkout.input.promoCode ?? undefined, checkout.now)
const { totals, promoCode } = await priceCheckout(checkout)
await forgivePromoLookup(checkout.userId, promoCode ?? undefined)
```

Đếm **trước** khi tra (người dò gửi song song không lọt), mã đúng thì trả lại lượt (khách thật không bị phạt).

### UC-20. Đặt hàng

Minh và Hà bấm **Đặt hàng** gần như cùng lúc. Đây là chỗ khó nhất của cửa hàng.

#### Trình duyệt gửi gì

```http
POST /api/v1/orders
Idempotency-Key: 6f1c…

{ "addressId": "…", "paymentMethod": "ONLINE", "shippingMethod": "STANDARD",
  "promoCode": "CHAY10",
  "expectedTotal": 1800000,
  "expectedLines": [ { "skuId": "…", "quantity": 1, "unitPrice": 2000000 } ] }
```

Hai trường `expected…` không dùng để tính tiền. Đó là lời khách nói "tôi đồng ý với đúng những thứ này". Server tính lại, lệch thì từ chối.

#### Lớp 1: một lần bấm, một đơn

Mạng chậm, Minh bấm lại. `place-once.service.ts`:

```ts
const { id, replayed } = await retryOnDuplicate(() =>
  withUserLock(request.userId, async (tx) => {
    const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
    if (existing === null) return { id: await create(tx), replayed: false }
    if (existing.requestHash !== requestHash) {
      throw new AppError('IDEMPOTENCY_KEY_REUSED', …)
    }
    return { id: existing.id, replayed: true }
  }),
)
```

- Khoá user: hai request của Minh chạy lần lượt.
- Tra key **trước mọi kiểm tra**: sau lần đầu giỏ đã rỗng, kiểm giỏ trước thì lần gửi lại báo `CART_EMPTY` thay vì trả đơn.
- `requestHash` là dấu vân tay của nội dung: cùng key mà nội dung khác là lỗi phía gọi.
- `UNIQUE` ở database là chốt cuối. Lỗi unique huỷ cả transaction nên phải chạy lại **từ bên ngoài**, tối đa 3 lần.
- Lỗi nghiệp vụ làm rollback, nên key không bị "cháy": sửa rồi bấm lại được.

#### Lớp 2: mọi bước trong một transaction

`order-placement.service.ts`:

```ts
const { lines, totals, promoCode, percent } = await priceCheckout(request, tx)
const address = await findOwnedAddress(userId, input.addressId, tx)
if (address === null) throw notFound('địa chỉ')
if (input.paymentMethod === 'COD') await assertCodAllowed(userId, tx)
assertExpectedTotal(input.expectedTotal, totals.total)
if (!isSameCart(input.expectedLines, lines)) { … 'VERSION_CONFLICT' }
await takeStock(lines, tx)
if (promoCode !== null) {
  await claimPromoCode({ code: promoCode, userId, percent, now: request.now }, tx)
}
const id = await saveOrder({ … }, request.now, tx)
await deleteOrderedLines(userId, lines.map((line) => line.skuId), tx)
```

Hoặc tất cả xảy ra, hoặc không gì cả. Không có trạng thái "đã trừ kho mà chưa có đơn".

#### Lớp 3: chống bán lố

Cách sai mà nhiều người viết đầu tiên:

```ts
const sku = await findSku(id)          // Minh đọc: còn 1. Hà đọc: còn 1
if (sku.stock >= qty) {                // cả hai đều qua
  await updateStock(id, sku.stock - qty) // bán hai đôi
}
```

Stride đưa điều kiện **vào trong câu UPDATE**:

```ts
const updated = await db.$executeRaw`
  UPDATE skus
  SET stock = stock - ${quantity}, reserved = reserved + ${quantity},
    version = version + 1, updated_at = now()
  WHERE id = ${skuId}::uuid AND stock >= ${quantity}
`
return updated === 1
```

PostgreSQL khoá dòng khi cập nhật. Minh tới trước, được khoá. Hà chờ, rồi điều kiện được kiểm lại trên giá trị mới: `stock = 0`, cập nhật 0 dòng. Hà nhận `OUT_OF_STOCK`.

```mermaid
sequenceDiagram
    participant M as Minh
    participant H as Hà
    participant DB as skus (stock=1)
    M->>DB: UPDATE … WHERE stock >= 1
    H->>DB: UPDATE … WHERE stock >= 1
    Note over H,DB: chờ khoá dòng
    DB-->>M: 1 dòng, COMMIT
    DB-->>H: 0 dòng → OUT_OF_STOCK
```

**Nhiều món thì coi chừng deadlock.** Đơn 1 khoá A chờ B, đơn 2 khoá B chờ A: cả hai đứng mãi. `takeStock` trừ theo `sku_id` tăng dần, nên mọi đơn khoá cùng một thứ tự. Thứ tự chung của cả hệ thống: **đơn → SKU → mã giảm giá**.

Thiếu nhiều dòng thì báo hết các dòng thiếu cùng lúc, và transaction rollback những dòng đã trừ.

#### Lớp 4: mã giảm giá

```sql
UPDATE promo_codes SET used_count = used_count + 1, updated_at = now()
WHERE code = $1 AND used_count < max_uses
  AND is_active AND expires_at > $2 AND percent = $3
```

Cùng một mẹo: điều kiện nằm trong câu ghi. Không giành được thì đọc lại mã để báo đúng lý do. Lượt mỗi khách thì đếm đơn chưa huỷ, an toàn nhờ khoá user.

#### Lớp 5: ghi đơn

```ts
const { id } = await insertOrder({ ...order, code: orderCode(now, randomBytes(6)) }, tx)
await markStockChanges({ reason: 'ORDER_PLACED', orderId: id }, tx)
await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
if (order.paymentMethod === 'ONLINE')
  await insertPayment({ orderId: id, amount: order.total }, tx)
```

- Đơn **chụp lại** tên, màu, size, giá, địa chỉ. Sửa sản phẩm hay địa chỉ về sau không đổi đơn cũ.
- Không gửi email trong request, chỉ ghi "cần gửi" (xem [UC-25](#uc-25-gửi-email)).
- Mã đơn ngẫu nhiên `STR-YYMMDD-XXXXXX`, không đoán được đơn kế tiếp.
- Đơn COD không tự huỷ nên mỗi khách tối đa **5 đơn COD chờ**, không thì một tài khoản hút cạn kho.

#### Kết quả

Minh được đơn `STR-…`, trạng thái `PENDING`, tổng 1.800.000₫. Hà thấy "Size 42 chỉ còn 0".

| Lớp | Chữa bệnh gì |
|---|---|
| Idempotency-Key | Bấm hai lần |
| Khoá user | Cùng một khách chạy chồng nhau |
| Transaction | Hỏng giữa chừng |
| UPDATE có điều kiện | Hai khách tranh một đôi |
| Sắp theo `sku_id` | Deadlock |
| `expectedTotal`, `expectedLines` | Giá hay giỏ đổi mà khách không biết |

---

## 5. Trả tiền

20:16. Đơn của Minh đã có, đôi giày đã giữ cho Minh trong 15 phút. Giờ phải trả tiền, ở một nơi ta không kiểm soát: trang của VNPay.

### UC-21. Thanh toán qua VNPay

#### Ba đường đi của thông tin

```mermaid
sequenceDiagram
    participant B as Trình duyệt
    participant A as API
    participant V as VNPay
    A-->>B: đơn + paymentUrl đã ký
    B->>V: mở trang thanh toán, nhập thẻ
    V->>A: IPN: máy chủ gọi máy chủ
    A-->>V: {"RspCode":"00"}
    V-->>B: chuyển về trang đơn
    A->>V: querydr: tự hỏi khi chờ lâu
```

| Đường | Ai gọi ai | Đổi trạng thái không |
|---|---|---|
| **IPN** | VNPay gọi API | Có, nếu chữ ký đúng |
| **Trang quay về** | Trình duyệt | **Không**, vì khách sửa được URL |
| **querydr** | API hỏi VNPay | Có, nếu phản hồi có chữ ký đúng |

#### Link thanh toán

Không cần gọi API nào để "tạo giao dịch" bên VNPay. Link chỉ là một URL được ký bằng khoá bí mật chung:

```ts
return `${merchant.paymentUrl}?${query}&vnp_SecureHash=${vnpaySign(query, merchant.hashSecret)}`
```

Khách sửa số tiền trên URL thì chữ ký không khớp. Hạn trả tính từ lúc **đặt đơn** + 15 phút, không phải từ lúc mở link, để trả lại lần hai không kéo dài hạn giữ hàng.

#### Nhận IPN

| Kiểm | Sai thì trả |
|---|---|
| Chữ ký (so bằng `timingSafeEqual`) | `97` |
| Mã giao dịch | `01` |
| Đủ mã kết quả | `99` |
| Lỗi bất ngờ của mình | `99`, để VNPay gọi lại |

Endpoint luôn trả HTTP 200 kèm `RspCode`, vì VNPay chỉ đọc body.

#### Ghi nhận: một hàm cho cả IPN lẫn đối soát

`modules/order/services/payment.service.ts`:

```ts
await lockOrderById(lockedOrderId, tx)
const payment = await lockPaymentForSettlement(paymentId, tx)
if (payment === null) return 'unknown_payment'
if (result.amount !== payment.amount) return 'amount_mismatch'
const { outcome, transactionNo: gatewayTransactionNo } = result
if (outcome === 'SUSPECT') { … await markPaymentSuspect(paymentId, new Date(), tx) … }
if (!canSettle(payment.status, outcome)) return 'already_settled'
await updatePaymentSettled({ id: paymentId, status: outcome, gatewayTransactionNo }, tx)
const orderId = payment.orderId
if (outcome === 'SUCCEEDED') await expirePendingPayments(orderId, tx)
if (outcome === 'SUCCEEDED' && (await updateOrderPaid(orderId, tx)))
  await insertOutboxEvent({ type: 'PAYMENT_SUCCEEDED', orderId, payload: {} }, tx)
```

Vì sao vẫn đúng khi mọi thứ lộn xộn:

| Tình huống | Chuyện gì xảy ra |
|---|---|
| Hai IPN giống nhau cùng lúc | Lần sau đợi khoá, thấy đã ghi, trả `02`. Không có email thứ hai |
| "Thất bại" tới sau "thành công" | `canSettle` không cho rời `SUCCEEDED` |
| Tiền về sau khi đơn đã huỷ | Vẫn ghi đã trả, để nhân viên thấy và hoàn |
| Mã `07`: đã trừ tiền, nghi gian lận | Không ghi thất bại. Đánh dấu nghi ngờ, chặn trả lại |
| Số tiền lệch | Không ghi gì |

`canSettle` là máy trạng thái của tiền, gói trong một dòng:

```ts
return from === 'PENDING' || (from === 'EXPIRED' && outcome === 'SUCCEEDED')
```

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> SUCCEEDED
    PENDING --> FAILED
    PENDING --> EXPIRED: đơn huỷ, hay mở giao dịch mới
    EXPIRED --> SUCCEEDED: tiền về trễ
```

Database chặn thêm: mỗi đơn tối đa **một** giao dịch `PENDING`.

#### Cổng nằm sau một interface

Luật của cửa hàng chỉ biết `PaymentGateway` (lấy link, tra cứu). Mọi chữ `vnp_` nằm trong module `payment`. Đổi cổng là viết thêm một bản cài đặt; test truyền cổng giả vào.

### UC-22. Thanh toán lại

Hà đặt một đôi khác, gõ sai OTP, bấm **Thanh toán lại**.

```ts
await guardAttempt(`pay:${request.userId}`, request.now, PAY_RATE_LIMIT)
return runInTransaction(async (tx) => {
  const found = await findOwnedOrderPaymentState(request.userId, request.code, tx)
  if (found === null) throw notFound('đơn hàng')
  const order = await lockOrderPaymentState(found.id, tx)
  if (!canRetryPayment(order, request.now, PAYMENT_TTL_MS)) { … 'PAYMENT_NOT_ALLOWED' }
  if (await hasSuspectPayment(order.id, tx)) { … 'PAYMENT_NOT_ALLOWED' }
  await expirePendingPayments(order.id, tx)
  await insertPayment({ orderId: order.id, amount: order.total }, tx)
  return withPaymentUrl(order.id, request, tx)
})
```

Tối đa 5 lần trong 15 phút. Khoá đơn rồi mới xét, vì IPN hay job quá hạn có thể vừa đổi nó.

Vẫn còn một khe: Hà trả ở tab cũ sau khi đã mở giao dịch mới, thành hai lần thu. Trang quản trị liệt kê các đơn "bị thu hai lần" để hoàn.

### UC-23. Tự huỷ đơn quá hạn

Hà bỏ đi. Sau 15 phút, worker (chạy mỗi phút) dọn:

```ts
const ids = await findOverdueOnlineOrderIds(new Date(now.getTime() - PAYMENT_TTL_MS), BATCH_SIZE)
let expired = 0
await forEachIsolated(ids, async (id) => {
  if (await runInTransaction((tx) => expireOrder(tx, id, now))) expired++
})
```

- **Mỗi đơn một transaction**: một đơn lỗi không kéo đổ cả lô.
- **Khoá đơn rồi xét lại**: nếu IPN đang ghi tiền thì job chờ, thấy đã trả và bỏ qua.
- Huỷ đi qua đúng đường của khách tự huỷ: trả kho, ghi lịch sử, gửi email.

### UC-24. Đối soát: khi IPN không tới

IPN có thể mất. Mỗi phút worker hỏi VNPay về giao dịch `PENDING` quá 5 phút, và giao dịch `EXPIRED` trong 24 giờ (hỏi thưa dần: 5 phút, 15 phút, rồi 1 giờ).

```ts
await forEachIsolated(due, async (payment) => {
  if (circuit.isOpen(now)) return
  if (!(await claimPaymentCheck({ id: payment.id, at: now, notSince }))) return
  report.checked++
  const outcome = await reconcileOne(payment, now, gateway)
  circuit.record(outcome !== 'unreachable', now)
  …
```

| Kỹ thuật | Để làm gì |
|---|---|
| Giành việc bằng UPDATE có điều kiện | Hai worker không hỏi trùng |
| Ghi lượt **trước** khi hỏi, lâu chưa hỏi đi trước | Giao dịch luôn lỗi không chiếm hết chỗ |
| Ngắt mạch: 5 lần hỏng liên tiếp thì nghỉ 5 phút | VNPay đang chết thì khỏi đợi 10 giây cho từng cái |

Kết quả hỏi được đi vào đúng `settlePayment` ở trên.

> **Giới hạn đang có:** máy chủ thật chưa kết nối được tới sandbox của VNPay, nên trên trang thật chỉ có IPN. Mất IPN thì đơn bị huỷ dù đã trả, phải xử lý tay.

### UC-25. Gửi email

Đặt đơn xong phải gửi thư. Làm tuần tự thì:

- ghi đơn rồi gửi: chết ở giữa thì mất thư;
- gửi rồi ghi: ghi lỗi thì khách nhận thư cho đơn không tồn tại.

PostgreSQL và máy chủ thư không chung một transaction được. Lời giải là **outbox**:

```mermaid
flowchart LR
    A[API: transaction] -->|đơn + sự kiện| O[(outbox_events)]
    R[relay mỗi 1 giây] --> O
    R -->|jobId = id sự kiện| Q[(BullMQ / Redis)]
    Q --> W[worker] --> S[SMTP]
```

```ts
return runInTransaction(async (tx) => {
  const events = await lockPendingOutboxEvents(BATCH_SIZE, tx)
  if (events.length === 0) return 0
  await publish(events as NotificationEvent[])
  const ids = events.map((event) => event.id)
  await updateOutboxDispatchedAt(ids, now, tx)
  return events.length
})
```

- Khoá lô bằng `FOR NO KEY UPDATE SKIP LOCKED`: hai worker lấy phần khác nhau, không chờ nhau.
- Đẩy xong mà chết trước khi đánh dấu: lần sau đẩy lại cùng `jobId`, hàng đợi bỏ qua.
- Redis chết: sự kiện nằm lại trong outbox. Đặt hàng không hề bị ảnh hưởng.

| Cài đặt hàng đợi | Giá trị | Vì sao |
|---|---|---|
| Số lần thử | 11, giãn gấp đôi từ 30 giây | Máy chủ thư hỏng qua đêm vẫn gửi được |
| Lệch ngẫu nhiên | ±25% | Thư không dội cùng lúc khi máy chủ sống lại |
| Chạy song song | 5, trần 8 thư/giây | Nhanh mà không vượt hạn mức SMTP |
| Cùng một đơn | Gửi lần lượt | "Đã giao" không tới trước "đã xác nhận" |
| Hết lượt | Giữ ở `failed` | Đẩy lại bằng tay được |

Thư được gửi **ít nhất một lần**, không phải đúng một lần: máy chủ nhận rồi mà phản hồi mất thì có thể gửi lại. `Message-ID` lấy theo id sự kiện để trình đọc thư nhận ra là một.

Minh nhận thư "đặt hàng thành công", rồi "thanh toán thành công".

---

## 6. Giao hàng và những lúc không suôn sẻ

Thứ Tư. Đơn của Minh đã trả, chờ Tuấn xử lý.

### Máy trạng thái đơn hàng

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED: nhân viên
    PENDING --> CANCELLED: khách, nhân viên, hệ thống
    CONFIRMED --> SHIPPING
    CONFIRMED --> CANCELLED
    SHIPPING --> DELIVERED
    SHIPPING --> CANCELLED: giao thất bại
```

Cả bảng này là một hằng số trong `order-status.ts`. Cặp nào không có thì không chuyển được. Server trả sẵn các trạng thái chuyển tới được, web chỉ vẽ nút.

#### Một đường đổi trạng thái duy nhất

Khách huỷ, nhân viên chuyển, job quá hạn đều gọi `applyTransition`:

```ts
await updateOrderStatus(change, tx)
await insertStatusHistory(change, tx)
await releaseHeldStock(transition, tx)
if (to === 'CANCELLED') {
  if (transition.restock !== false) await returnStock(transition, tx)
  if (order.promoCode !== null) await releasePromoCodeUse(order.promoCode, tx)
  await expirePendingPayments(order.id, tx)
}
const payload = { from: order.status, to, reason: transition.reason }
await insertOutboxEvent({ type: 'ORDER_STATUS_CHANGED', orderId: order.id, payload }, tx)
```

Thêm một luật mới (ví dụ sổ kho) chỉ sửa một chỗ, không luồng nào bị quên.

### UC-26. Xem đơn của mình

Danh sách mới nhất trước, chi tiết kèm lịch sử trạng thái. Truy vấn lọc theo `userId`: đơn của người khác trả `404` chứ không `403`, để không lộ là nó tồn tại.

### UC-27. Tìm và xác nhận đơn

**Chuyện.** Tuấn lọc đơn chờ, tìm theo mã, email hay tên khách (không dấu), bấm **Xác nhận**.

```ts
const order = await lockSeenOrder(code, input.version, tx)
if (!canTransition(order.status, input.to, 'STAFF')) { … 'INVALID_TRANSITION' }
if (input.to === 'CONFIRMED' && awaitsPayment(order)) {
  throw new AppError('ORDER_NOT_PAID', …)
}
```

`lockSeenOrder` làm hai việc: khoá đơn, rồi so `version` Tuấn đang thấy.

- **Khoá** lo chuyện hai transaction chạy cùng lúc.
- **Version** lo chuyện người bấm dựa trên màn hình cũ.

Hai câu hỏi khác nhau nên cần cả hai. Đơn online chưa trả thì không xác nhận được.

### UC-28. Giao cho vận chuyển, sửa mã vận đơn

```ts
if (input.to === 'SHIPPING' && input.trackingCode === undefined) {
  throw fieldError('trackingCode', 'Nhập mã vận đơn')
}
```

Chọn hãng thì khách có link tra cứu ở trang đơn và trong email. Lúc này đôi giày **rời kho**: `reserved` giảm, `stock` không đổi vì đã trừ từ lúc đặt.

Gõ nhầm mã thì sửa được khi đơn còn đang giao. Trạng thái không đổi nên phải ghi nhật ký riêng (`order.tracking`). Lưu lại y như cũ thì không tăng `version`, để người khác không bị báo xung đột vô cớ.

### UC-29. Giao thành công

`SHIPPING → DELIVERED`. Đơn được đánh dấu đã trả tiền (đơn COD thu tiền lúc này), ghi thời điểm giao. Từ đây Minh được đánh giá, được yêu cầu trả hàng trong 30 ngày, và đơn được tính vào doanh thu.

### UC-30. Khách tự huỷ đơn

```ts
const order = await lockOrder({ code: request.code, userId: request.userId }, tx)
if (order === null) throw notFound('đơn hàng')
if (!canTransition(order.status, 'CANCELLED', 'CUSTOMER')) throw notCancellable(order)
```

Chỉ huỷ được khi còn `PENDING`.

**Cảnh đua.** Hà bấm Huỷ đúng lúc Tuấn bấm Xác nhận. Cả hai cần khoá dòng đơn. Ai tới trước thì người kia đọc được trạng thái mới và bị từ chối. Kho chỉ được trả một lần.

### UC-31. Nhân viên huỷ, giao thất bại

Huỷ đơn đã xác nhận phải ghi lý do. Khi đang giao mà thất bại, hàng có thể đã mất hay hỏng, nên Tuấn được chọn có nhập lại kho không:

```ts
const restock = order.status !== 'SHIPPING' || input.restock !== false
…
if (input.to === 'CANCELLED' && !restock) {
  const log = { actorId, targetId: order.id, targetLabel: code, after: { restock } }
  await recordAudit({ ...log, action: 'order.write_off' }, tx)
}
```

Hàng còn trong kho thì luôn cộng lại, không cho chọn. Hàng ra khỏi sổ mà không bán thì phải tra được ai quyết.

### UC-32. Ghi nhận hoàn tiền

Đơn đã trả mà bị huỷ thì nợ khách. Stride **không gọi API hoàn tiền**: Lan hoàn tay ở cổng VNPay rồi ghi nhận.

```ts
const order = await lockOrder({ code }, tx)
…
const charges = await findCharges(order.id, tx)
const charge = charges.find(({ id }) => id === paymentId)
if (charge === undefined) throw notFound('giao dịch đã thu')
if (!refundableIds(order.status, charges).has(paymentId))
  throw new AppError('REFUND_NOT_ALLOWED')
```

Mọi lần hoàn, từ huỷ đơn hay trả hàng, đi qua một hàm ghi:

```ts
export async function writeRefund(refund: NewRefund, tx: Db): Promise<void> {
  const { total, charged, refunded } = await findRefundBalance(refund.orderId, tx)
  if (refunded + refund.amount > (charged || total)) throw new AppError('REFUND_NOT_ALLOWED')
  await insertRefund(refund, tx)
}
```

Tổng hoàn không bao giờ vượt số đã thu, và vì đang khoá đơn nên bấm hai lần cũng chỉ ghi một.

---

## 7. Sau khi nhận hàng

### UC-33. Yêu thích

```ts
return withUserLock(userId, async (tx) => {
  const productId = await findVisibleProductId(slug, tx)
  if (productId === null) throw notFound('sản phẩm')
  if (await hasFavorite(userId, productId, tx)) return
  if ((await countFavorites(userId, tx)) >= MAX_FAVORITES) { … 'FAVORITES_FULL' }
  await insertFavorite(userId, productId, tx)
})
```

Tối đa 100. Thêm cái đã có thì không làm gì. Sản phẩm ngừng bán vẫn nằm trong danh sách nhưng ẩn đi, bán lại thì hiện.

### UC-34. Báo khi có hàng

**Chuyện.** Hà đăng ký trên size 42 đã hết.

```ts
if (sku.stock !== 0) {
  throw new AppError('SIZE_IN_STOCK', {
    detail: 'Size này vừa có hàng lại, bạn mua được ngay.',
  })
}
```

Hàng về do đâu cũng được (nhập kho, huỷ đơn, trả hàng), nên không gắn lời báo vào từng chỗ đó. Worker **quét** mỗi phút các đăng ký mà size đã có hàng:

```ts
return runInTransaction(async (tx) => {
  if (!(await claimStockAlert(alert, now, tx))) return false
  const event: MailEvent = { type: 'STOCK_ALERT_DUE', payload: alert }
  await insertOutboxEvent(event, tx)
  return true
})
```

Đánh dấu và ghi sự kiện cùng transaction, nên mỗi đăng ký đúng một thư. Quét thì trễ tối đa một phút, đổi lại không đường nhập hàng nào quên báo.

### UC-35. Viết đánh giá

Chỉ người **đã được giao** sản phẩm mới viết được, mỗi người một đánh giá cho mỗi sản phẩm.

```ts
if (!(await hasDeliveredPurchase(userId, productId, tx))) {
  throw new AppError('REVIEW_NOT_ALLOWED', …)
}
const before = await lockOwnReview(productId, userId, tx)
const after =
  before === null
    ? await insertReview({ productId, userId, ...input }, tx)
    : await updateReviewById(before.id, input, tx)
await updateProductRating(productId, ratingChange(before, after), tx)
```

Tổng sao và số đánh giá lưu sẵn trên sản phẩm, cộng trừ theo **phần chênh lệch** (`ratingChange`) trong cùng transaction. Trang danh sách không phải tính lại từ hàng nghìn đánh giá.

### UC-36. Ẩn đánh giá

Phúc ẩn đánh giá vi phạm. Điểm sản phẩm đổi ngay, và bấm ẩn hai lần không trừ điểm hai lần vì phần chênh lệch lúc đó bằng 0. Khách sửa thì vẫn ẩn, xoá thì bị từ chối: nếu xoá được, viết lại là hiện trở lại.

### UC-37. Yêu cầu đổi trả

**Chuyện.** Minh thấy giày chật, gửi yêu cầu trong 30 ngày từ lúc giao.

```ts
const { id } = await ownOrder(userId, code)
return runInTransaction(async (tx) => {
  await lockOrderById(id, tx)
  const order = await ownOrder(userId, code, tx)
  const { returnable } = toOrderReturns(order, now)
  …
  if (input.items.some((line) => line.quantity > (left.get(line.skuId) ?? 0))) {
    throw fieldError('items', 'Số lượng vượt quá số còn đổi trả được')
  }
  const amount = refundAmount(order, input.items)
```

Số còn trả được = số đã mua trừ số trong các yêu cầu chưa bị từ chối. Khoá đơn **rồi đọc lại**, nên hai yêu cầu cùng lúc không trả quá số đã mua.

**Tiền hoàn:** giá món trả, trừ phần giảm giá chia theo tỷ lệ, không hoàn phí giao.

```ts
return value - Math.ceil((order.discount * value) / order.subtotal)
```

Phần trừ làm tròn **lên**: trả lẻ nhiều lần cộng lại không bao giờ vượt số khách đã trả. Đơn COD phải kèm tài khoản ngân hàng, chỉ người có quyền hoàn tiền mới thấy.

### UC-38. Xử lý đổi trả

```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> APPROVED
    REQUESTED --> REJECTED
    APPROVED --> RECEIVED: nhập lại kho hoặc không
    APPROVED --> REJECTED: hàng gửi về không đúng
    RECEIVED --> REFUNDED: chỉ quản trị
```

```ts
const allowed = nextReturnStatuses(current.status).includes(to)
if (!allowed || !(await updateReturnStatus(change, tx))) { … 'INVALID_TRANSITION' }
if (to === 'RECEIVED' && restock) {
  await markStockChanges({ reason: 'RETURN_RECEIVED', orderId: current.orderId, actorId }, tx)
  for (const line of current.items.toSorted(bySkuId)) {
    await incrementStock(line.skuId, line.quantity, tx)
  }
}
if (to === 'REFUNDED') await refundReturn(current, actorId, tx)
```

`updateReturnStatus` là UPDATE có điều kiện trên trạng thái cũ, nên hai lần bấm "đã nhận hàng" chỉ một lần thắng: hàng không nhập kho hai lần. Từ chối phải có lý do, mỗi bước Minh đều nhận email.

---

## 8. Thứ Bảy: Lan nhìn lại tuần

### UC-39. Doanh thu và việc cần làm

Trang tổng quan: doanh thu so với kỳ trước, hàng bán chạy, và việc đang chờ (đơn chờ, chờ hoàn tiền, yêu cầu trả, hết hàng, đánh giá mới).

**Luật tính:** doanh thu vào **ngày giao**, hoàn tiền trừ vào **ngày hoàn**. Nhờ vậy số của ngày đã qua không bao giờ đổi, nên chốt được vào bảng `daily_sales`:

```ts
const stored = await findStoredSales(since)
const last = stored.at(-1)?.date
const live = await findDailySales(startOf(last === undefined ? since : addDays(last, 1)))
return [...stored, ...live]
```

Ngày đã qua đọc từ bảng, hôm nay tính trực tiếp. Worker chốt sau nửa đêm 10 phút, để transaction bắt đầu lúc 23:59 kịp commit. Ngày tính theo giờ Việt Nam.

Các truy vấn của trang được xếp để dùng ít kết nối: mở dashboard không được làm khách đặt hàng phải chờ.

### UC-40. Xuất CSV

Đơn hoặc doanh thu theo khoảng ngày, tối đa một năm. Đọc theo lô 500 và ghi dần ra phản hồi, không gom cả file trong bộ nhớ.

- Ngăn cột bằng `;` và có BOM, để Excel mở đúng tiếng Việt.
- **Chống chèn công thức:** tên khách kiểu `=HYPERLINK(…)` sẽ được Excel chạy. Ô bắt đầu bằng `= + - @` được vô hiệu.
- File đơn chứa tên và email khách, nên mỗi lần xuất ghi nhật ký (`recordExport`).

### UC-41. Đổi vai trò, khoá tài khoản

Cùng hàm ở [UC-01](#uc-01-phân-quyền-nhân-viên). Khoá thì thu hồi mọi phiên **trong cùng khoá dòng user** với việc xoay token, nên không phiên nào lọt lại. Đăng nhập tài khoản bị khoá báo `ACCOUNT_LOCKED` chỉ sau khi đúng mật khẩu.

### UC-42. Xem nhật ký

Lọc theo người làm, việc, tên hay mã. Tài khoản database của ứng dụng **không sửa, không xoá được** bảng này: kẻ chiếm được API cũng không xoá được dấu vết.

---

## 9. Chủ Nhật: 1.000 người, 100 đôi

### UC-43. Đặt lịch mở bán

Phúc chọn phối màu, giờ mở, giờ đóng. Đợt chưa kết thúc thì phối màu đó **không bỏ giỏ được**, chỉ "Mua ngay".

### UC-44. Xem đợt mở bán, đếm ngược

Trước giờ mở, hàng nghìn người hỏi cùng một thứ. Kết quả được giữ lại 1 giây:

```ts
const upcomingDrops = shareFor(config.CACHE_URL === undefined ? 0 : 1000, (now) =>
  findUpcomingDrops(now),
)
```

1.000 request trong một giây chỉ tốn một lần đọc database. Phản hồi kèm giờ của server, để đồng hồ máy khách sai cũng đếm ngược đúng.

### UC-45. Mua ngay

Luật: mỗi người một đôi, chỉ trả qua VNPay, giữ suất 15 phút. Không có bảng "suất giữ": **đơn chưa trả chính là suất giữ**, quá hạn thì job ở [UC-23](#uc-23-tự-huỷ-đơn-quá-hạn) huỷ và trả kho.

```ts
return inTurn(async () => {
  if ((await findOrderByIdempotencyKey(userId, idempotencyKey)) === null)
    await guardAttempt(`drop:${userId}`, now, DROP_RATE_LIMIT)
  await assertNotSoldOut(purchase)
  const requestHash = dropRequestHash({ dropId, ...input })
  return placeOnce(purchase, requestHash, (tx) => createDropOrder(tx, purchase, requestHash))
})
```

Bốn lớp, từ ngoài vào:

| Lớp | Chống cái gì |
|---|---|
| `inTurn` | Chỉ cho số giao dịch bằng nửa pool database chạy cùng lúc; nửa còn lại cho người đang xem hàng. Quá 1.000 người chờ thì 503 |
| `guardAttempt` | Một người bấm liên tục (10 lần/phút) |
| `assertNotSoldOut` | Đa số đến sau khi hết: trả lời bằng một câu đọc, không mở transaction |
| `placeOnce` + `takeStock` | Chính là cơ chế của UC-20: không trùng, không lố |

`assertNotSoldOut` chỉ là **đường tắt**, đọc ngoài khoá nên có thể lỡ nhịp. Ai lọt qua vẫn bị câu `UPDATE` chặn.

`inTurn` là giới hạn chung của mọi bản API: mỗi chỗ là một phần tử trong sorted set của Redis, có hạn 30 giây để tiến trình chết không giữ chỗ mãi.

**Kết quả đo:** đúng 100 đơn, không có lỗi 5xx. Đúng ngay từ bản đầu nhờ câu `UPDATE`; phần phải tối ưu là để người đang xem hàng không bị chậm (mục 11.2).

---

## 10. Hậu trường

### UC-46. Giới hạn số lần gọi

Hai loại:

| Loại | Ví dụ |
|---|---|
| Chung theo IP | Mỗi phút 300 request cho cả API |
| Theo việc | Đăng nhập, đăng ký, tra mã, thanh toán lại, mua ở đợt |

Bộ đếm ở Redis, mỗi lần đếm là **một bước** bằng script Lua. Redis hỏng thì mỗi tiến trình đếm trong bộ nhớ: kém chính xác nhưng cửa vẫn đóng. Quá hạn mức trả `429` kèm `Retry-After`.

### UC-47. Cache danh mục

Danh mục đọc rất nhiều, đổi rất ít.

```mermaid
flowchart LR
    B[Trình duyệt<br/>ETag: hỏi lại] --> N[Nginx<br/>giữ 2 giây]
    N --> R[Redis cache<br/>tối đa 30 giây]
    R --> DB[(PostgreSQL)]
```

**Xoá cache bằng số phiên bản.** Khoá là `catalog:{version}:{url}`. Nhân viên ghi thành công thì tăng số phiên bản, mọi bản cũ thành rác ngay.

```ts
const version = (await redis.get(VERSION_KEY)) ?? '0'
const key = `catalog:${version}:${path}`
```

Đọc phiên bản **trước** khi đọc database. Làm ngược, một bản tính từ dữ liệu cũ sẽ bị cất vào phiên bản mới.

**Chống giẫm đạp.** Khoá vừa hết hạn, 200 request cùng thấy trống. Một `Map` giữ việc đang đọc: request sau chờ kết quả của request đầu. Nginx làm tương tự bằng `proxy_cache_lock`.

Đánh đổi: khách có thể thấy dữ liệu cũ vài giây. Giá lúc **đặt hàng** thì luôn đọc từ database.

### UC-48. Theo dõi và cảnh báo

| Công cụ | Trả lời câu hỏi |
|---|---|
| Log JSON có `requestId` | Request này đi qua đâu |
| Prometheus | Bao nhiêu request, chậm, lỗi |
| Grafana | Biểu đồ và cảnh báo |
| Tempo (OpenTelemetry) | Thời gian của một request nằm ở đâu |

Cảnh báo: lỗi 5xx tăng, outbox kẹt, email hỏng, việc nền không chạy, chưa sao lưu, đĩa sắp đầy. Mỗi vòng lặp nền ghi "lần thành công cuối":

```ts
running = task()
  .then(succeeded, onError)
  .finally(() => {
    if (!stopped) timer = setTimeout(tick, intervalMs)
  })
```

Không dùng `setInterval`: chạy **xong** mới hẹn lần sau, lần chậm không chồng lên lần kế.

**Tắt êm:** nhận `SIGTERM` thì ngừng nhận việc mới, đợi việc đang làm xong, rồi mới đóng Redis và database. Mọi chỗ chờ database đều có hạn, database mất thì trả `503` kèm `Retry-After`.

### UC-49. Sao lưu

`pg_dump` mỗi ngày, giữ 7 bản trên VPS, worker chép bản mới nhất lên R2 mỗi giờ. Mất cả máy vẫn còn dữ liệu.

### UC-50. Đưa bản mới lên

Gộp vào `main` → CI xanh → build image, quét lỗ hổng, đẩy lên GHCR → SSH chạy `deploy.sh`:

1. Kéo image trước khi đổi gì.
2. Chụp database.
3. Chạy migration.
4. Bật API mới **cạnh** API cũ, đợi khoẻ, đợi Nginx nhận ra, rồi mới tắt cái cũ.
5. Hỏng thì quay về bản trước.

Vì bản cũ chạy song song với schema mới, và quay lại không đảo migration, mọi migration phải **mở rộng trước, thu hẹp sau**: thêm cột, dùng cột ở bản sau, bỏ cột cũ sau nữa.

API và worker dùng tài khoản database chỉ đọc ghi dữ liệu: lỡ có lỗ SQL injection cũng không `DROP TABLE` được.

---

## 11. Rút lại

### 11.1. Mỗi kỹ thuật chữa một bệnh

| Bệnh | Thuốc | Gặp ở |
|---|---|---|
| Hai người tranh một món | UPDATE có điều kiện | UC-06, 20, 45 |
| Đếm rồi mới ghi | Khoá user | UC-16, 17, 18, 33 |
| Hỏng giữa chừng | Transaction | UC-20 |
| Deadlock | Khoá theo một thứ tự | UC-20, 31 |
| Người dùng nhìn dữ liệu cũ | `version` | UC-03, 05, 27 |
| Gửi lại | Idempotency-Key, đặt số lượng, `GREATEST`, `jobId` | UC-16, 18, 20, 25 |
| Ghi hai nơi | Outbox | UC-25 |
| Tin nhắn trùng, trễ | Máy trạng thái chỉ đi một chiều | UC-21 |
| Tin nhắn mất | Đối soát | UC-24 |
| Hệ thống ngoài chết | Hạn chờ, ngắt mạch, thử lại giãn dần | UC-24, 25 |
| Đọc quá nhiều | Cache có phiên bản | UC-47 |
| Quá tải | Xếp hàng, từ chối sớm | UC-11, 45 |

### 11.2. Câu chuyện tối ưu

Một luật: **đo trước, tìm đúng chỗ nghẽn, thêm đúng một thứ, đo lại.** Số trên máy dev chỉ để so trước và sau; số trên VPS (2 vCPU, 4 GB) mới là sức thật.

| Bước | Làm gì | Kết quả | Bài học |
|---|---|---|---|
| Mốc gốc | 200.000 đơn, tăng tải tới khi hỏng | Gãy ở 120 người, ~270 request/giây | Không đoán, xem `pg_stat_statements` |
| Index | Theo câu chậm | Danh sách đơn 66 → 0,1 ms; điểm gãy **không đổi** | Index vô ích khi phải đọc gần hết |
| Gộp truy vấn | 8 câu đếm thành 1 | 70 → 86 request/giây | `Promise.all` không miễn phí: mỗi câu một kết nối |
| Cache Redis | Danh mục | 200 người, 540 request/giây, p95 1.305 → 195 ms | Gỡ một chỗ nghẽn thì chỗ kế lộ ra |
| Hai bản API | Thử trên 2 nhân | p95 195 → 639 ms, không giữ | Thêm tiến trình không thêm CPU |
| Mở bán | Giới hạn 5 lượt mua cùng lúc | Người xem p99 4–6 s → 0,6–1,4 s | Xếp hàng ở cửa rẻ hơn chen bên trong |
| Đo VPS | Máy thật | 464 request/giây; lộ lỗi Nginx hết file descriptor | Đo trên đúng máy sẽ chạy |
| 1 triệu đơn | `delivered_at`, bảng doanh số ngày, index một phần | 180 ngày: 116 → 8 ms | Tính sẵn thứ không đổi |
| Nginx giữ 2 giây | Cache trước API | 1.032 → 14.718 request/giây | Rẻ nhất là không tới API |
| Giới hạn băm mật khẩu | Hàng chờ | Người xem p95 6,4 → 0,1–1 s khi đăng nhập dồn | Quá tải thì phải chọn hi sinh gì |
| Gửi thư song song | 5 cùng lúc | 200 thư: 138 → 25 giây | |
| Deploy không gián đoạn API | Bật mới rồi tắt cũ | Lỗi 502: 34–431 → 0 | |

**Đo rồi không làm:** phân trang keyset (nhanh hơn vài ms nhưng mất số trang), chia bảng nhật ký theo tháng, PgBouncer. Kỹ thuật nổi tiếng không tự có lợi cho bài toán của mình. Chi tiết ở [11. Nhật ký hiệu năng](11-nhat-ky-hieu-nang.md).

### 11.3. Lỗi đáng nhớ

Một đợt rà soát tìm ra 104 lỗi (3 nặng), đã sửa hết.

| Lỗi | Bài học |
|---|---|
| Lấy link thanh toán gọi vào địa chỉ IPN: chữ ký đúng, thiếu mã kết quả, bị ghi "thất bại", IPN thật tới sau bị bỏ | Chữ ký đúng không có nghĩa là đúng loại thông điệp. Thiếu dữ liệu không phải một kết quả |
| Mã `07` (đã trừ tiền) bị ghi thất bại | Kết quả từ ngoài không chỉ có đúng và sai |
| Gõ "500.000" lưu thành 500 | Định dạng số theo vùng là chuyện của tiền |
| Đơn COD không có trần, hút cạn kho được | Thứ gì giữ tài nguyên miễn phí đều cần trần |
| Hai quản trị hạ quyền nhau, không còn ai | Khoá một dòng không giữ được luật về nhiều dòng |
| Redis chết lúc khởi động làm worker treo | Hỏi cho từng phụ thuộc: nó chết, chậm, trả rác thì sao |
| Ký tự `NUL`, số quá lớn thành lỗi 500 | Kiểm ở biên: lỗi của người gửi phải là 4xx |
| 30 lỗi 500 lúc mở bán, chỉ trên VPS | Máy dev không giống máy thật |

### 11.4. Chỗ còn yếu

- VPS chưa gọi được VNPay: không đối soát được trên trang thật. Các phần dựa vào đó (hỏi cổng trước khi huỷ đơn, hoàn tiền qua API, so sổ cuối ngày) đã hoãn.
- Deploy còn gián đoạn 1–2 giây khi Nginx được tạo lại.
- Tìm kiếm chưa chịu lỗi gõ sai.
- Chưa có giám sát từ ngoài VPS: cả máy chết thì không ai báo.
- Một VPS là một điểm hỏng duy nhất.

### 11.5. Tự kiểm tra

Trả lời được mười câu này là nắm được phần khó.

1. Bỏ `AND stock >= qty` khỏi câu UPDATE, thay bằng `if` trong code, hỏng thế nào?
2. Vì sao tra Idempotency-Key phải đứng trước kiểm giỏ rỗng?
3. Khoá dòng và cột `version` khác nhau ở đâu?
4. Vì sao trang VNPay quay về không được đổi trạng thái đơn?
5. Hai IPN giống nhau cùng lúc: cái gì ngăn email thứ hai?
6. Vì sao không gọi máy chủ thư ngay trong request đặt hàng?
7. Đọc số phiên bản cache **sau** khi đọc database thì lỗi xảy ra theo trình tự nào?
8. Thấy refresh token cũ, vì sao huỷ cả family thay vì chỉ từ chối?
9. Vì sao giỏ không giữ hàng mà đơn chưa trả lại giữ?
10. Vì sao giới hạn số lượt mua cùng lúc lại làm mọi người nhanh hơn?

<details>
<summary>Đáp án ngắn</summary>

1. Hai request cùng đọc "còn 1", cả hai qua `if`, bán hai đôi.
2. Sau lần đặt đầu giỏ đã rỗng, lần gửi lại sẽ báo `CART_EMPTY` thay vì trả đơn.
3. Khoá lo hai transaction chạy cùng lúc; `version` lo người quyết định dựa trên màn hình cũ.
4. URL đó đi qua trình duyệt, khách sửa được.
5. Khoá đơn và giao dịch, rồi `canSettle`: lần sau thấy đã ghi nên dừng.
6. Không chung transaction: hoặc mất thư, hoặc gửi thư cho đơn không tồn tại; và khách phải chờ máy chủ thư.
7. Đọc dữ liệu cũ → nhân viên sửa, tăng phiên bản → đọc phiên bản mới → cất dữ liệu cũ dưới phiên bản mới.
8. Không biết bên nào là chủ thật; bên kia có thể đang giữ token mới nhất.
9. Bỏ giỏ không tốn gì nên bị lạm dụng được; đơn là cam kết, có hạn 15 phút và trần số đơn.
10. Ít việc chạy cùng lúc thì không giành nhau kết nối; người chờ nằm trong bộ nhớ, rẻ.

</details>
