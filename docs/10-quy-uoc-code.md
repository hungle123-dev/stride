# 10. Quy ước code

| Trạng thái | Cập nhật | Quyết định liên quan |
|---|---|---|
| Đã duyệt | 2026-12-26 | [ADR-0002](adr/0002-mvc-service.md), [ADR-0008](adr/0008-tang-repository.md), [ADR-0016](adr/0016-frontend-theo-bulletproof-react.md), [ADR-0019](adr/0019-api-chia-theo-module.md) |

Tài liệu này chốt **cách viết code**, để mọi file đọc như do một người viết. Những phần đã có chỗ riêng thì chỉ dẫn link, không chép lại:

- tầng, luật phụ thuộc, cấu trúc thư mục: [03. Kiến trúc](03-architecture.md) mục 3;
- hợp đồng HTTP (URL, dạng phản hồi, mã trạng thái, mã lỗi): [05. API](05-api.md);
- tổ chức test: [07. Test plan](07-test-plan.md) mục 3.

Gặp trường hợp chưa có quy ước: làm giống chỗ gần nhất đã theo quy ước, rồi thêm quy ước vào đây trong cùng PR. Muốn đổi một quy ước thì sửa tài liệu này và mọi chỗ bị ảnh hưởng trong cùng một PR, để code không có hai kiểu cùng lúc.

## 1. Chung cho API và web

### 1.1. Ngôn ngữ

| Thứ | Ngôn ngữ | Ví dụ |
|---|---|---|
| Tên file, biến, hàm, kiểu | Tiếng Anh | `placeOrder`, `OrderDetail` |
| Comment, JSDoc | Tiếng Việt, giải thích **vì sao** | `// Khoá user trước khi tra key: request cùng key chạy lần lượt` |
| Câu người dùng đọc: `detail` của lỗi, nhãn, thông báo | Tiếng Việt | `'Giỏ hàng đang trống.'` |
| `message` của `Error` nội bộ (lỗi lập trình, không tới client) | Tiếng Việt | `new RangeError('Thời lượng không hợp lệ: 15x')` |
| Câu log (tham số thứ hai của logger) | Tiếng Anh, chữ thường, không dấu chấm | `logger.warn({ err }, 'outbox relay failed')` |
| Tên test | Tiếng Anh, mở đầu bằng động từ ở thì hiện tại | `it('FR-ORD-02: rolls back every line when one SKU is short')` |
| Tên kịch bản E2E (`e2e/tests/`) | Tiếng Việt, kể việc khách làm trên giao diện | `test('E2E-3 (FR-ORD-10, BR-09): khách huỷ đơn chờ xác nhận…')` |

Câu log viết tiếng Anh vì log được tìm bằng grep và đọc lẫn với log của thư viện.

### 1.2. TypeScript

- Mọi package `extends` `tsconfig.base.json`; tsconfig của package chỉ ghi phần khác (`lib`, `types`, `module`).
- `exactOptionalPropertyTypes` bật. Viết `x?: T` theo mặc định. Chỉ thêm `| undefined` khi nơi gọi chuyển tiếp một giá trị có thể là `undefined`, ví dụ `signal?: AbortSignal | undefined`. Đầu ra Zod của trường tuỳ chọn luôn có `| undefined`, nên dữ liệu sửa một phần đi vào repository bằng kiểu `Changes<T>` (mục 2.2).
- `interface` cho hình dạng object. `type` cho union, alias và kiểu suy ra (`z.output`, `Prisma.XGetPayload`, `ReturnType`).
- Tập giá trị cố định viết bằng mảng `as const` cộng kiểu suy ra, không dùng `enum`:
  ```ts
  export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'] as const
  export type OrderStatus = (typeof ORDER_STATUSES)[number]
  ```
- Không `any`. Chỉ ép kiểu bằng `as` khi dữ liệu đi qua một ranh giới không có kiểu (`response.json()`, `$queryRaw`); khi đó ghi comment vì sao.
- Luôn `===`. Không `console.log`: dùng `logger`, hoặc `process.stdout.write` trong script.

### 1.3. Hàm

- Hàm có tên viết bằng `function`. Arrow function chỉ dùng cho callback và giá trị truyền vào hàm khác.
  Ngoại lệ: controller và middleware khai `export const x: RequestHandler = async (req, res) => …` để nhận kiểu của Express.
- Hàm trả `Promise` luôn khai `async`.
- Hàm tối đa khoảng 40 dòng. Component có thể dài hơn vì JSX, nhưng quá 60 dòng thì oxlint (`max-lines-per-function`) báo lỗi: tách component con hoặc hook. Trong một file, hàm export đứng trước, hàm phụ đứng sau theo thứ tự được gọi.
- Hàm export có quá 2 tham số thì gom thành một object, không tính `db` và `signal` (hai tham số này luôn đứng cuối):
  ```ts
  setCartItem({ userId, skuId, quantity })     // không phải setCartItem(userId, skuId, quantity)
  findOwnedAddress(userId, id, tx)            // 2 tham số + db: giữ nguyên
  ```
- **Thời gian** truyền vào qua tham số `now: Date`. Chỉ controller, middleware, job và `worker.ts` gọi `new Date()`. Service và models không có giá trị mặc định cho `now`.
- Báo lỗi bằng `throw`. Không `throw` chuỗi, không trả `null` hay `false` để báo lỗi. `null` chỉ có nghĩa "không có dữ liệu", `false` chỉ có nghĩa "điều kiện không thoả" (mục 2.3).

### 1.4. Import

- Thứ tự import do Prettier sắp, không sắp bằng tay: `node:` → package → `../` → `./`.
- Mỗi module chỉ import một lần (oxlint `import/no-duplicates`). Nếu chỉ lấy kiểu thì viết `import type { … }`; nếu lấy cả giá trị lẫn kiểu thì đánh dấu kiểu ngay trong câu import: `import { toMoney, type Money } from …`.
- Import tương đối luôn ghi đuôi `.ts`/`.tsx`.

### 1.5. Đặt tên

| Loại | Kiểu viết | Ví dụ |
|---|---|---|
| File, thư mục | `kebab-case`; hậu tố tầng theo 03 mục 3.2 | `order-status.ts`, `cart.service.ts` |
| Biến, hàm, thuộc tính | `camelCase` | `itemCount`, `findCartLines` |
| Kiểu, interface, component | `PascalCase` | `CartLine`, `ProductCard` |
| Hằng cấp module, giá trị cố định | `UPPER_SNAKE_CASE` | `MAX_CART_LINES`, `ORDER_DETAIL_SELECT` |
| Trường boolean trong dữ liệu | tiền tố `is`, `has`, `can` | `isActive`, `isDefault`, `canCheckout` |
| Từ viết tắt | viết như từ thường | `skuId`, `apiRequest`, `findSkuStock` |

### 1.6. Comment

- Comment nói **vì sao**, không thuật lại code. Comment trong thân hàm dùng `//`.
- Hàm, kiểu export nào hiện thực luật nghiệp vụ thì có JSDoc `/** */` ghi mã yêu cầu: `/** BR-07: phí cố định, miễn phí từ ngưỡng. */`.
- Không để code đã comment lại. `TODO` phải kèm số issue: `// TODO(#123): …`.

### 1.7. Export và code chết

- Chỉ export thứ được dùng ở file khác. Kiểu nằm trong chữ ký của một hàm export thì export theo.
- Hết dùng thì xoá trong cùng PR làm cho nó hết dùng.

## 2. API

### 2.0. Module

API chia theo module (`src/modules/<module>/`), trong module chia tầng ([03. Kiến trúc](03-architecture.md) mục 3).

- Code mới vào module của nghiệp vụ nó. Chỉ đưa vào `shared/` thứ từ hai module dùng và không thuộc riêng module nào.
- `index.ts` chỉ `export … from`, ghi đúng tên, không dùng `export *`; chỉ công bố thứ module khác đang dùng.
- Cần dữ liệu của module khác thì gọi hàm nó công bố và truyền `tx`; không viết repository đọc hộ bảng của module khác nếu đã có hàm sẵn.

### 2.1. Tên theo tầng

| Tầng | Mẫu tên | Ví dụ |
|---|---|---|
| `http/*.routes.ts` | `<nhóm>Router`, quản trị `<nhóm>AdminRouter`; một file một nhóm URL | `orderRouter`, `orderAdminRouter` |
| `http/*.controller.ts` | `<httpMethod><Tài nguyên>`, đúng method của route; hành động con lấy theo danh từ con của URL | `getOrders`, `postOrder`, `patchAddress`, `deleteCartItem`, `postCancellation` |
| `services/` | `list<Nhiều>`, `get<Một>`, `create`, `update`, `delete`; `set<X>` cho ghi đè idempotent; thao tác nghiệp vụ không phải CRUD dùng động từ của nghiệp vụ. Không dùng `add`, `remove`, `clear` | `listAddresses`, `getCart`, `createColorway`, `setCartItem`, `setStock`, `placeOrder`, `cancelOrder`, `transitionOrder` |
| `repositories/` | chỉ các động từ `find`, `count`, `insert`, `update`, `upsert`, `delete`, `lock`, `claim`, `release`, `has`, và động từ nghiệp vụ `revoke`, `expire`, `mark`, `consume`, `increment`, `decrement`; `ById` khi tìm, khoá, sửa, xoá một dòng theo id của chính nó; `findOwned<X>` cho truy vấn lọc theo chủ; ghi có điều kiện ghi rõ điều kiện | `findOwnedAddress`, `countLowStock`, `lockProductById`, `updateStockIfVersion`, `revokeIfActive`, `claimPromoCodeUse` |
| `http/*.schema.ts` | body: `<động từ><Tài nguyên>Schema`; query: `<tài nguyên>ListQuerySchema`; params: `<tài nguyên><Khoá>ParamsSchema`. Kiểu `z.output` bỏ đuôi `Schema`, thêm `Input`, `Query`, `Params` | `createAddressSchema` → `CreateAddressInput`; `productListQuerySchema` → `ProductListQuery` |
| `models/` | đổi dạng: `to<X>`; điều kiện: `can<X>`, `is<X>`; phép tính: danh từ | `toProductCard`, `canTransition`, `orderTotals`, `shippingFee` |

**Phạm vi dữ liệu.** Khi một tài nguyên có cả hai phía, đặt tiền tố `My` cho dữ liệu của người gọi và `Admin` cho dữ liệu của mọi khách: `listMyOrders`, `listAdminOrders`. Tài nguyên chỉ có một phía thì không thêm tiền tố: `getCart`.

**Controller gọi service qua namespace**, để tên controller không trùng tên service:

```ts
import * as addressService from '../services/address.service.ts'

export const deleteAddress: RequestHandler = async (req, res) => {
  const { id } = parseInput(addressIdParamsSchema, req.params)
  await addressService.deleteAddress(authOf(req).userId, id)
  res.status(204).end()
}
```

### 2.2. Kiểu dữ liệu giữa các tầng

| Kiểu | Nằm ở | Quy ước |
|---|---|---|
| Kết quả đọc | `repositories/` | `<X>Row = Prisma.<Model>GetPayload<{ select: typeof <X>_SELECT }>`; `SELECT` viết `as const satisfies Prisma.<Model>Select`. Chỉ viết `interface` bằng tay cho kết quả của `$queryRaw` |
| Dữ liệu ghi | `repositories/` | `New<X>` khi tạo, `<X>Changes = Changes<New<X>>` khi sửa một phần; trước khi đưa vào `data` của Prisma thì bỏ khoá `undefined` bằng `definedOnly` |
| Đầu vào đã kiểm | `http/*.schema.ts` | `<X>Input`, `<X>Query`, `<X>Params` (mục 2.1) |
| Phản hồi | `services/` | Tên theo tài nguyên: `OrderDetail`, `Cart`, `AdminProductDetail`. Hàm đổi dạng `to<X>(row)` nằm trong service, hoặc ở `models/` khi là hàm thuần dùng chung. Phản hồi giống hệt `Row` thì dùng alias: `export type Address = AddressRow` |
| Kiểu miền dùng chung | `models/` | `OrderStatus`, `Role`, `Money`, `Gender`, `ColorFamily`… chỉ khai một lần, trong `models/` của module sở hữu hoặc `shared/models/`; seed và test import từ đây |

### 2.3. Repository

- Mọi hàm có chữ ký `export async function name(…, db: Db = prisma): Promise<T>`. `db` luôn là tham số cuối và luôn có mặc định, để service gọi được cả trong lẫn ngoài transaction.
- Một hàm, một truy vấn có tên (hoặc một nested write của Prisma). Không có luật nghiệp vụ ([ADR-0008](adr/0008-tang-repository.md)).
- Đọc một dòng mà không có thì trả `null`; đọc nhiều thì trả `[]`. Ghi có điều kiện trả `boolean`: `true` nghĩa là chính lần gọi này đã ghi.
- Vi phạm unique: chỉ bắt trong helper `rethrowUniqueViolation(write, { <tên constraint>: '<trường>' })`. Helper này ném `UniqueViolationError(field)`, rồi service đổi thành `AppError`. Không kiểm `P2002` ở chỗ nào khác.
- Phân trang nhận `{ skip, take }` do `pageWindow(query)` (`models/page.ts`) tính. Nếu hai dòng bằng nhau theo khoá sắp xếp thì xếp thêm theo `id`, để phân trang không lặp hay sót dòng.
- SQL thô chỉ viết bằng tagged template `$queryRaw`…`` hoặc `Prisma.sql`. oxlint chặn các bản `Unsafe`.

### 2.4. Service

- Mỗi hàm export là một use case. Service quyết định ranh giới transaction (`runInTransaction`, `withUserLock`) và truyền `tx` xuống repository.
- Một service chỉ gọi service khác khi dùng lại cả một use case, ví dụ đọc lại chi tiết sau khi ghi. Hàm dùng chung không phải use case (đổi dạng, quy tắc phí giao hàng) thì đặt ở `models/` hoặc trong file của nó; không import chéo service chỉ để lấy một hàm phụ.
- Đọc `config` ở service khi cần. Models nhận các giá trị cấu hình qua tham số.

### 2.5. Controller

- Thứ tự cố định: `parseInput` cho params → query, headers → body → gọi service → ghi `res`. Không có `if` nghiệp vụ.
- Người gọi lấy bằng `authOf(req)`. Service nhận `userId` khi đó là **chủ dữ liệu**, nhận `actorId` khi đó là **người thao tác** lên dữ liệu của người khác (kèm `role` nếu luật phụ thuộc vai trò).
- Mã trạng thái theo [05. API](05-api.md) mục 2: tạo mới `201`, không có nội dung `204`, còn lại `200`.
- Dạng body theo [05. API](05-api.md) mục 1: danh sách là `{ data }` hoặc `{ data, meta }`; một tài nguyên là object trần, không bọc.

### 2.6. Lỗi

- Mã lỗi và HTTP status khai ở `shared/infra/app-error.ts` (bảng `ERROR_STATUS`, mỗi mã một status), giải thích ở [05. API](05-api.md) mục 3. Thêm mã mới thì sửa cả hai chỗ.
- Ném bằng `throw new AppError(code, { detail, errors })`. Hai trường hợp hay gặp đã có helper:
  - `notFound('đơn hàng')` → `404 NOT_FOUND`, `detail` là "Không tìm thấy đơn hàng.";
  - `fieldError('category', 'Danh mục không tồn tại')` → `400 VALIDATION_ERROR` gắn với đúng ô. `message` hiện dưới ô nên viết ngắn, không dấu chấm; `detail` là chính câu đó thêm dấu chấm. Lỗi của một ô mà có mã riêng thì truyền mã ở tham số thứ ba: `fieldError('slug', 'Slug đã được dùng', 'SLUG_TAKEN')`.
- `detail` là một hoặc vài câu tiếng Việt hoàn chỉnh, **kết thúc bằng dấu chấm**. Câu đầu nói chuyện gì đã xảy ra, câu sau nói khách làm gì tiếp (nếu có): `'Đơn vừa được người khác cập nhật. Hãy tải lại rồi thử lại.'` Không đưa câu SQL, stack hay dữ liệu của người khác vào `detail`.
- `errors[]`: với `VALIDATION_ERROR` luôn có dạng `{ path, message }`; với mã khác là object có khoá cố định, ghi trong 05-api.
- Tiêu đề lỗi (`ERROR_TITLES`) là cụm từ ngắn, không có dấu chấm.

### 2.7. Log

- Trong request dùng `req.log`, ngoài request dùng `logger`. Dữ liệu đặt ở object đầu (`{ err, orderId }`), không nối vào chuỗi.
- Mức log và những gì không được ghi: [08. Vận hành](08-operations.md) mục 4.

### 2.8. Luồng ghi dữ liệu

Mọi luồng ghi theo một khuôn:

kiểm đầu vào → mở transaction → khoá → đọc lại dưới khoá → kiểm luật → ghi → nhật ký hoặc lịch sử → sự kiện outbox → đọc kết quả trong cùng transaction → trả về.

- Gọi ra ngoài (VNPay, SMTP, R2) và băm mật khẩu nằm ngoài transaction.
- Khoá bằng `FOR NO KEY UPDATE`, qua hàm `lock…` của repository. Hàm khoá đọc luôn dòng vừa khoá khi service cần dữ liệu của nó. Luồng đụng nhiều bảng khoá theo một thứ tự: đơn → giao dịch → SKU (theo id tăng dần) → mã giảm giá.
- `DELETE` luôn trả 204, kể cả khi không có gì để xoá.
- Nhật ký chỉ ghi khi có thay đổi thật (`recordAudit` tự bỏ qua). Đổi trạng thái đơn ghi ở `order_status_history`, không ghi thêm nhật ký.
- `version` dùng cho đơn hàng, tồn kho, sản phẩm, phối màu và mã giảm giá: hai người cùng sửa thì người lưu sau nhận 409 `VERSION_CONFLICT`. Các form khác: người lưu sau thắng.

### 2.9. Một việc, một cách

| Việc | Cách duy nhất |
|---|---|
| Gửi email | sự kiện outbox → BullMQ → handler |
| Đếm giới hạn | `shared/infra/rate-counter.ts` |
| Trùng UNIQUE thành lỗi của một ô | `uniqueConflict` |
| Tìm không dấu | `matchesText` |
| Schema id, sửa một phần, ô tìm kiếm | `idParams`, `nonEmptyPatch`, `adminSearch` |
| Phân trang | `pageWindow` và `toPage` |
| Lưu ảnh, sao lưu lên R2 | `createBucket` |

Những cặp dưới đây có lý do để tồn tại cả hai. Ngoài bảng này, hai cách cho một việc là lỗi.

| Cặp | Khi nào dùng cái nào |
|---|---|
| `withUserLock` / `runInTransaction` | Luật tính theo khách (giỏ, yêu thích, sổ địa chỉ, đánh giá, phiên, idempotency) thì khoá khách. Còn lại mở transaction rồi khoá dòng cần đổi |
| `AppError` / `Error` | Lỗi trả cho người dùng là `AppError`; lỗi lập trình hay hạ tầng là `Error` |
| Prisma / SQL | Mặc định Prisma. SQL chỉ khi Prisma không làm được: khoá dòng, `UPDATE` có điều kiện, tìm không dấu, gộp số liệu |
| Outbox / `repeatEvery` | Email đi qua outbox. `repeatEvery` cho việc theo giờ: hết hạn đơn, đối soát, dọn dữ liệu, sao lưu, tìm size có hàng lại |
| Bộ đếm Redis / bộ nhớ | Bộ nhớ chỉ là dự phòng khi Redis hỏng, sau cùng một hàm |

## 3. Web

### 3.1. File và export

- Vai trò của file nhận theo thư mục, như 03 mục 3.2: trang ở `app/routes/`, trong tính năng có `api/`, `components/`, `hooks/`, `stores/`, `utils/`. Hậu tố vẫn giữ: `*-page.tsx`, `use-*.ts`, `*-api.ts`, `*-errors.ts`.
- Import trong cùng thư mục dùng `./`; còn lại dùng `@/` (từ `src/`), không viết `../`.
- Mỗi file `.tsx` export đúng một component, trùng tên file: `cart-line-row.tsx` → `CartLineRow`. Component con chỉ file đó dùng thì để trong file và không export.
- Trang tên `<X>Page`, có JSDoc ghi route và story, và luôn có `<title>`:
  ```tsx
  /** "Đơn của tôi" (WEB-11): `/tai-khoan/don-hang?page=n`, mới nhất trước. */
  export function MyOrdersPage() {
    return (
      <section>
        <title>Đơn của tôi | Stride</title>
        …
  ```
  Tiêu đề trang quản trị viết theo dạng `<Tên> | Quản trị Stride`.
- Dùng một tính năng từ bên ngoài chỉ qua `index.ts` của nó; `app/` cũng theo luật này. Trang cần nhiều tính năng thì ghép chúng ở `app/routes/`, không để tính năng này gọi tính năng kia chỉ để dựng trang.

### 3.2. Component

- Props: tối đa 3 thì khai ngay trong chữ ký; từ 4 trở lên thì khai `interface <Component>Props` ngay trên component. Luôn destructure props trong chữ ký, không viết `props.x`.
- Prop nhận sự kiện tên `on<Sự kiện>`: `onSelect`, `onSave`, `onCancel`.
- Kiểu con của phản hồi API dùng tên đã export trong `*-api.ts` (`Colorway`, `SizeOption`). Không dẫn xuất lại `ProductDetail['colorways'][number]` ở từng file.
- **Giao diện dùng chung nằm ở `components/`**, chia sáu nhóm: `actions/`, `forms/`, `display/`, `navigation/`, `overlays/`, `feedback/` ([ADR-0017](adr/0017-he-component-studio.md)). Tính năng không viết lại class Tailwind của các thành phần này; `className` truyền vào chỉ để đặt vị trí (`mt-4`, `md:hidden`, `self-center`).
  - `Button`, và `ButtonLink` cho liên kết trông như nút. Biến thể: `primary`, `secondary`, `danger`, `link`, `danger-link`. Cỡ: `sm` (34 px), `md` (mặc định, 46 px; 40 px ở trang quản trị), `block` (58 px, nút chính kín bề ngang). Góc theo `--control-radius`; mỗi màn hình chỉ một nút `primary`. Mặc định `type="button"`; nút gửi form ghi rõ `type="submit"`.
  - `IconButton` (nút chỉ có hình, bắt buộc `label`), `TextButton` (nút trông như chữ), `ToggleButton` (giữ trạng thái chọn), `Chip` (bộ lọc đang bật).
  - `TextField`, `Select`, `Textarea`: ô có nhãn, lỗi gắn qua `aria-describedby`; `hideLabel` khi nhãn chỉ cho trình đọc màn hình. Ô không kèm nhãn dựng sẵn dùng `TextInput` (`look`: `field`, `inline` cho ô trong bảng, `bare`), tự đặt `label` hoặc `aria-label`.
  - `Checkbox`, `Radio`, `Switch`, `ChoiceCard` (thẻ chọn một), `ChoiceTile` (ô chọn vẽ bằng hình), `RatingInput`, `InlineSelect`, `PasswordInput`.
  - `FormAlert` cho lỗi chung của form; `NoticeText` cho kết quả của một thao tác (mục dưới).
  - `Tag` (trạng thái đơn: `neutral`, `dark`, `warning`, `info`, `success`; bảng quản trị: `plain`, `positive`), `DataTable`, `LoadingMessage`, `ErrorMessage`, `Pagination`, `Price`, `Icon`, `Disclosure` (mục mở gập), `BackLink` (về trang danh sách), `StickyBar` (nút chính dính đáy ở màn hẹp), `PageHeading` (đầu trang quản trị), `Card` (khung ở trang quản trị), `Swatch` (ô màu), `Table` (bảng nhỏ), `Breadcrumb`, `Menu` (menu thả xuống), `Sheet` (ngăn kéo từ cạnh phải), `EmptyState` (danh sách trống, trang 404), `Steps` (ba bước mua hàng).
  - Khung trang quản trị, trang nào cũng theo: `PageHeading` với việc chính ở góc phải; lọc một hàng bằng `FilterBar` (ô chọn áp dụng ngay); lọc theo trạng thái nhiều mức bằng `LinkTabs`; bảng `DataTable`; thêm và sửa trong `Sheet`; danh sách trống bằng `EmptyState`.

  Ngoài `components/` không viết tay nút, ô nhập, ô chọn, bảng, hộp thoại, mã màu hex hay import hằng class: `pnpm ui:guard` chặn trên CI ([ADR-0017](adr/0017-he-component-studio.md)). Danh sách ngoại lệ `scripts/ui-guard/exceptions.json` đang rỗng và giữ như vậy.

  Class chỉ dùng ở một chỗ thì viết tại chỗ; chuỗi class dùng nhiều lần trong một file thì đặt thành hằng `UPPER_SNAKE_CASE` ở đầu file.
- Nhánh hiển thị của một query đi theo thứ tự `isPending` → `isError` → rỗng → có dữ liệu:
  ```tsx
  if (orders.isPending) return <LoadingMessage what="đơn hàng" />
  if (orders.isError) return <ErrorMessage what="đơn hàng" error={orders.error} />
  if (orders.data.meta.total === 0) return <p>Bạn chưa có đơn hàng nào.</p>
  ```
  Trang chi tiết gặp `400` hoặc `404` thì hiện `<NotFoundPage />`; kiểm bằng `isNotFound(error)` của `lib/api-client.ts`.
- Kết quả của một thao tác (đã lưu, lỗi) dùng kiểu `Notice = { tone, text } | null` và component `NoticeText`: lỗi có `role="alert"`, thành công có `aria-live="polite"`. Kết quả cần thêm liên kết (như "Xem giỏ hàng") vẫn dùng kiểu `Notice`, chỉ phần hiển thị viết tại chỗ.

### 3.3. Dữ liệu

- `*-api.ts` chỉ gọi `apiRequest` của `lib/api-client.ts`. Hàm GET tên `fetch<X>`; các hàm khác dùng cùng động từ với service ở API: `createAddress`, `setCartItem`, `placeOrder`. Tham số `signal?: AbortSignal` đứng cuối và được truyền tiếp dạng `{ signal }`.
- Kiểu phản hồi khai trong `*-api.ts`, trùng tên với kiểu ở API; kiểu mà nhiều tính năng cùng trả về thì khai ở `types/api.ts`. Phản hồi có phân trang dùng `Paged<T>` của `lib/api-client.ts`.
- Hook đọc tên `use<X>`. Hook ghi có hai dạng:
  - chỉ một thao tác: `use<Động từ><X>`, trả về `useMutation` (`usePlaceOrder`);
  - nhóm nhiều thao tác: `use<X>Mutations`, trả về object (`useCartMutations`, `useProductMutations`).
- Query key: mỗi tài nguyên khai một object `<tài nguyên>Keys` trong file hook của nó, và mọi chỗ đều dùng nó, không viết mảng key tại chỗ. `all` là gốc; `lists()`, `details()` là gốc của từng nhóm, để làm mới cả nhóm. Dữ liệu riêng của người dùng có key bắt đầu bằng `'me'`, để bị xoá khi đăng xuất.
  ```ts
  export const orderKeys = {
    all: ['me', 'orders'] as const,
    lists: () => [...orderKeys.all, 'list'] as const,
    list: (page: number) => [...orderKeys.lists(), page] as const,
    detail: (code: string) => [...orderKeys.all, 'detail', code] as const,
  }
  ```
- Trang cần đăng nhập nằm dưới route `RequireLogin` (`app/router.tsx`), nên không tự kiểm phiên hay `Navigate`, và hook của nó không cần chờ phiên. Hook dữ liệu riêng mà dùng được ở trang công khai (`useCart` cho header) thì tự đọc `useSession()` và đặt `enabled`. Trang không truyền cờ `enabled` vào hook.
- Web không tính tiền và không kiểm quyền (03 mục 2). Hằng số của luật nghiệp vụ (`MAX_LINE_QUANTITY`…) chỉ dùng để báo trước cho khách, và ghi mã BR/FR nguồn.

### 3.4. Form

- Mặc định là form không điều khiển, đọc bằng `FormData` và `readText(data, name)` (`utils/form-data.ts`; mật khẩu thì đọc nguyên, không bỏ khoảng trắng). Chỉ dùng state điều khiển khi giao diện phải phản ứng theo từng lần gõ, như danh sách ảnh hay ô tồn kho.
- Gửi form bằng mutation (dùng `isPending`), hoặc bằng `useFormSubmit(onSave)` (`hooks/use-form-submit.ts`) khi `onSave` do trang truyền vào. Hook trả `formRef`, `errors`, `setErrors`, `saving`, `saved`, `submit`. Không tự giữ `saving`/`saved` bằng `useState`.
- Form có `noValidate`. Trình duyệt chỉ kiểm trước những gì chắc chắn sai; lỗi từ API đổi bằng `formErrorsFrom`, rồi focus tới ô lỗi đầu tiên bằng `useFocusFirstError`.
- Câu báo lỗi theo `code` nằm ở `*-errors.ts`, viết bằng `messageFor(error, { CODE: … }, fallback)`. Số trong câu lấy từ hằng, không ghi cứng.

### 3.5. URL

- Đường dẫn có tham số hay query string thì dựng bằng helper của tính năng (`productListPath`, `productDetailPath`, `loginPath`, `registerPath`), không nối chuỗi trong component. Đường dẫn tĩnh thì viết thẳng.
- Đọc số trang bằng `readPage(params)`. Đổi bộ lọc bằng `withParam`; hàm này tự bỏ `page`.

### 3.6. Giao diện (Stride Studio)

Token khai một lần trong `src/index.css` (ADR-0017); component dùng tên token, không ghi mã màu.

- **Màu.** Thang `neutral-50 → 950` là xám ngả xanh của bản mock; chữ là `ink`. `brand` chỉ để trang trí (vạch ở logo, chấm), `accent` cho chữ đỏ nhỏ và nền có chữ trắng. Trạng thái dùng cặp chữ/nền `warning`/`warning-soft`, `info`, `success`, `danger`. Không dùng `red-*`, `green-*`, `amber-*`, `blue-*` mặc định của Tailwind. Màu không đứng một mình: trạng thái luôn có chữ (`Tag`).
- **Chữ.** Inter cho mọi chữ, số dạng `tabular-nums` (đặt sẵn ở `body`). Barlow Condensed 800 chỉ cho tiêu đề lớn viết hoa, qua utility `font-display-caps`.
- **Bo góc.** `--control-radius`: nút viên thuốc ở trang khách, 6 px ở trang quản trị; khung `rounded-[10px]`; hộp thoại `rounded-[14px]`. Một bóng duy nhất `shadow-float` cho thứ nổi trên trang.
- **Mật độ.** Trang quản trị đặt `data-density="compact"` ở khung trang: ô nhập 48 px, nút 40 px, chữ 14 px. `components/` đọc biến `--field-height`, `--button-height`, `--control-text`, `--control-radius`, nên tính năng không truyền cỡ.
- **Chuyển động.** Chỉ CSS (ADR-0018): 160 ms mặc định, 260 ms (`duration-slow`) cho tấm trượt và phần mở rộng, đường cong `ease-studio`. `index.css` tắt hết khi người dùng chọn giảm chuyển động.

## 4. Test

Phần gốc ở [07. Test plan](07-test-plan.md) mục 3. Bổ sung:

- Tên mọi `it`/`test` **mở đầu** bằng một mã: mã yêu cầu (FR, NFR, BR), mã test case (`TC-ORD-04`), mã kịch bản (`E2E-1`), hoặc mã story khi test không gắn với yêu cầu nào (`WEB-05`, test hạ tầng `INF-xx`).
- `describe` của test endpoint ghi `'<METHOD> /api/v1/<path>'`, tham số đường dẫn viết như Express (`:code`). Unit test ghi tên hàm hoặc tên module.
- Factory có dạng `make<X>(overrides = {})`, chỉ một tham số. Khoá ngoại nằm trong `overrides` (`makeAddress({ userId })`); thiếu thì factory tự tạo bản ghi cha. Bảng nối cũng có factory riêng (`linkSport`).
- Integration test chỉ gọi `prisma` trực tiếp khi đang kiểm ràng buộc của database, trong các file `*-constraints.int.test.ts`.
- Ở web, server giả nằm ở `src/testing/mocks/fake-<vùng>.ts`, builder tên `sample<X>(n, overrides)`.

## 5. Kiểm tra tự động

Quy ước nào máy kiểm được thì giao cho máy; phần còn lại kiểm khi review theo checklist của PR.

| Quy ước | Công cụ | Trạng thái |
|---|---|---|
| Tên file, hậu tố tầng | `ls-lint` | Có |
| Phụ thuộc giữa tầng và tính năng | `dependency-cruiser` | Có |
| Không `any`, `console`, `==`; SQL tham số hoá | oxlint | Có |
| Lỗi hay gặp, code chậm | oxlint nhóm `suspicious`, `perf` (luật tắt ghi lý do trong `.oxlintrc.json`) | Thêm cùng tài liệu này |
| Định dạng | Prettier | Có |
| Thứ tự import | Prettier, plugin sắp import | Thêm cùng tài liệu này |
| Import trùng | oxlint `import/no-duplicates` | Thêm cùng tài liệu này |
| tsconfig chung, `exactOptionalPropertyTypes` | `tsc` | Thêm cùng tài liệu này |
| Phiên bản dependency đồng bộ | `catalog:` của pnpm | Thêm cùng tài liệu này |
| Test nào cũng có ID | `pnpm trace` chặn khi có test chưa có mã ở đầu tên, cả trên CI | Có (REF-09) |
| Tên theo tầng, dạng lỗi, giao diện dùng chung, form | Review | Checklist trong PR template |
