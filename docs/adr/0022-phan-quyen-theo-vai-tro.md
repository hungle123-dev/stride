# ADR-0022: Phân quyền theo vai trò, bảng quyền trong code

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** ADM-16 (ghi lại quyết định đã làm)

## Bối cảnh

Cửa hàng có nhân viên kho, nhân viên bán hàng và quản trị; mỗi người chỉ được làm phần việc của mình (FR-ADM-12). Access token là JWT sống 15 phút, mang `role` lúc cấp (ADR-0007).

## Các lựa chọn đã cân nhắc

1. **Tin `role` trong token:** không tốn truy vấn, nhưng hạ quyền chỉ có hiệu lực sau tối đa 15 phút.
2. **Bảng quyền trong database:** đổi quyền không cần deploy, nhưng thêm bảng, màn hình quản lý và cache cho một thứ hiếm khi đổi.
3. **Bảng quyền trong code, đọc lại vai trò từ database ở `/admin`:** hạ quyền có hiệu lực ngay, tốn một truy vấn theo khoá chính cho mỗi request quản trị.

## Quyết định

Chọn 3. Bốn vai trò `CUSTOMER`, `WAREHOUSE`, `SALES`, `ADMIN`. Bảng quyền duy nhất ở `shared/models/role.ts`; mọi route `/admin` đi qua `requireStaff` rồi `requirePermission`, và test bắt route chưa khai quyền. Request của khách chỉ kiểm chữ ký token.

Khoá tài khoản thì thu hồi mọi refresh token. Nhân viên bị khoá mất quyền quản trị ngay; **khách bị khoá còn dùng được access token đang có tới khi nó hết hạn, tối đa 15 phút.** Chấp nhận điều này để request của khách không phải đọc database chỉ để kiểm khoá.

## Hệ quả

- (+) Đổi quyền là một dòng code có review và test.
- (−) Thêm vai trò mới phải deploy.
- **Xem lại khi:** cần chặn một khách ngay lập tức (gian lận thanh toán), hoặc cửa hàng tự đặt vai trò.
