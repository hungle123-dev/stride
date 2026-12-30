# 06. Quản trị

Người trong cửa hàng sửa dữ liệu mà khách đang dùng. Ba mối lo: hai người sửa đè nhau, sửa xong không biết ai sửa, và báo cáo làm chậm người mua.

## 1. Luật chung cho mọi thao tác ghi

```mermaid
flowchart LR
    A[authenticate<br/>requireStaff<br/>requirePermission] --> B[kiểm input<br/>Zod] --> C[transaction:<br/>khoá dòng, so version,<br/>ghi, ghi nhật ký] --> D[xoá cache danh mục]
```

**Khoá lạc quan.** Màn sửa gửi lại `version` đã đọc. Đã có người sửa thì `409 VERSION_CONFLICT`, không đè.

```ts
if (current !== expected) throw new AppError('VERSION_CONFLICT')
```

**Nhật ký.** `recordAudit` ghi ai, việc gì, trên cái gì, trước và sau, **trong cùng transaction**. Thao tác rollback thì không có dòng nhật ký ma. Lưu mà không đổi gì thì không ghi. Tài khoản của ứng dụng không sửa, xoá được bảng này.

## 2. Sản phẩm

- Slug sinh từ tên. Trùng thì thêm đuôi ngẫu nhiên; `UNIQUE` là chốt chặn.
- Tạo sản phẩm chưa cho hiển thị. Muốn bật phải có ít nhất một phối màu đang bật, **có ảnh và có size**.
- Size mới tạo có tồn bằng 0. Tồn chỉ đổi qua màn tồn kho, để mọi thay đổi có dấu vết.
- Ghi thành công thì tăng phiên bản cache: khách thấy giá mới trong vài giây.

## 3. Ảnh sản phẩm

Ảnh **không đi qua API**.

```mermaid
sequenceDiagram
    participant W as Web
    participant A as API
    participant R as R2
    W->>A: xin chỗ tải (loại, dung lượng)
    A-->>W: uploadUrl đã ký + publicUrl
    W->>R: PUT file
    W->>A: lưu publicUrl vào phối màu
```

API chỉ ký một URL cho đúng loại và cỡ file, tên file ngẫu nhiên. Máy chủ nhỏ không phải giữ file trong bộ nhớ (ADR-0020).

## 4. Tồn kho

Màn tồn kho hiện ba số:

| Số | Nghĩa |
|---|---|
| Bán được | `stock` |
| Chờ giao | `reserved`: đã đặt, chưa xuất |
| Trên kệ | tổng hai số: đếm được bằng tay |

Nhân viên đặt số "bán được". Cùng lúc khách vừa mua một đôi thì `version` đã đổi, nhân viên nhận số mới nhất và nhập lại, không ghi đè mất lần trừ kho.

Mọi thay đổi kho được trigger ghi vào `stock_movements` (bao nhiêu, vì sao, đơn nào, ai). Tổng các thay đổi luôn bằng tồn hiện tại.

## 5. Người dùng

- Đổi vai trò, khoá tài khoản. Không tự đổi chính mình.
- Phải còn **ít nhất một quản trị** đang mở. Hai quản trị hạ quyền nhau cùng lúc: `lockAdminChanges` buộc hai thao tác chạy lần lượt, người sau thấy không còn ai khác và bị từ chối. Khoá riêng từng dòng user thì không bắt được trường hợp này.
- Chỉ trao vai trò nhân viên cho email đã xác minh.
- Khoá tài khoản thu hồi mọi phiên ngay.

## 6. Đợt mở bán

Chọn phối màu, giờ mở, giờ đóng. Trong lúc đợt chưa kết thúc, phối màu đó chỉ mua được bằng "mua ngay", không bỏ giỏ được. Luồng mua ở [03-dat-hang.md](03-dat-hang.md).

`GET /drops` được gọi dồn dập lúc sắp mở bán, nên kết quả được giữ 1 giây: một nghìn request cùng giây chỉ tốn một lần đọc.

## 7. Trang tổng quan

Doanh thu so với kỳ trước, hàng bán chạy, việc cần làm (đơn chờ, chờ hoàn tiền, yêu cầu trả, hết hàng, đánh giá mới).

**Doanh thu tính vào ngày giao; hoàn tiền trừ vào ngày hoàn.** Nhờ vậy số của một ngày đã qua không bao giờ đổi, và chốt được vào bảng doanh số ngày:

```ts
const stored = await findStoredSales(since)                  // ngày đã chốt
const live = await findDailySales(ngày sau ngày chốt cuối)   // hôm nay: tính trực tiếp
return [...stored, ...live]
```

Chốt chậm 10 phút sau nửa đêm, để transaction bắt đầu lúc 23:59 kịp commit.

**Không chiếm pool.** Ba chuỗi truy vấn chạy song song, trong mỗi chuỗi lần lượt: trang này dùng nhiều nhất 3 trong 10 kết nối. Nhân viên mở dashboard không làm khách đặt hàng phải chờ.

## 8. Xuất CSV

Ngăn bằng `;`, có BOM để Excel đọc đúng tiếng Việt. Mỗi lần xuất ghi nhật ký.

**Chèn công thức.** Tên khách kiểu `=HYPERLINK(…)` sẽ được Excel chạy như công thức. Ô bắt đầu bằng `= + - @` được thêm dấu `'` phía trước, kể cả khi nằm sau một dấu ngăn giữa chuỗi.

## 9. Báo khi có hàng

Khách đăng ký trên size hết hàng. Worker **quét** đăng ký mà size đã có hàng, không quan tâm hàng về do đâu (nhập kho, huỷ đơn, trả hàng). Nhờ vậy không có đường nhập hàng nào quên báo. `claimStockAlert` bảo đảm mỗi đăng ký chỉ xếp một thư.

## Tự kiểm tra

1. Vì sao nhật ký phải cùng transaction với thay đổi?
2. Vì sao ngày đã qua chốt được, còn hôm nay thì không?
3. "Quét định kỳ" hơn "gọi báo ở chỗ nhập kho" ở điểm nào, thua ở điểm nào?
