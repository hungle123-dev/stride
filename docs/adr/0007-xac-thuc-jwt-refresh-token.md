# ADR-0007: Xác thực bằng access token JWT ngắn hạn và refresh token xoay vòng

- **Trạng thái:** Chấp nhận (đầu M2). Phạm vi thu hồi khi token bị dùng lại: cả family
- **Ngày:** 2026-12-22
- **Story:** AUTH-02 (M2)

## Bối cảnh

- Web (SPA) và API chạy cùng origin (Vite proxy ở dev, cùng domain ở staging).
- Cần đăng xuất được, và thu hồi được phiên khi token bị lộ.
- Muốn học cả JWT lẫn cách quản lý phiên an toàn (bài G8.02).
- Không có hạ tầng Redis ở bản 1.

## Các lựa chọn đã cân nhắc

1. **Session phía server + cookie `httpOnly`:** đơn giản, thu hồi ngay lập tức. Nhược điểm: mỗi request phải tra session trong database; không luyện được JWT.
2. **JWT dài hạn lưu trong `localStorage`:** dễ làm. Nhược điểm: lỗ hổng XSS là mất token; không thu hồi được. **Loại.**
3. **Access token JWT 15 phút (giữ trong bộ nhớ) + refresh token ngẫu nhiên trong cookie `httpOnly`, lưu hash trong DB, xoay vòng và phát hiện dùng lại:** request thường không chạm DB; thu hồi được trong ≤ 15 phút; chống XSS đánh cắp token dài hạn. Nhược điểm: phức tạp hơn; trong ≤ 15 phút sau khi bị thu hồi, access token vẫn còn dùng được.
4. **OAuth2/OIDC qua nhà cung cấp ngoài** (Google, Auth0): không phải tự lưu mật khẩu. Nhược điểm: phụ thuộc bên ngoài; không học được cách tự xây.

## Quyết định

Chọn **phương án 3**, chi tiết ở [06. Bảo mật, mục 3](../06-security.md#3-xác-thực). Đăng nhập bằng Google (phương án 4) có thể thêm sau, như một cách đăng nhập bổ sung.

## Hệ quả

- (+) Request thường chỉ cần kiểm tra chữ ký JWT; hợp với scale ngang ở M7.
- (+) Phát hiện được refresh token bị đánh cắp và dùng lại.
- (−) Ân hạn 20 giây cho token vừa được thay (hai tab cùng làm mới, phản hồi bị mất): trong khoảng đó token cũ vẫn đổi được phiên. Phiên đã đăng xuất thì không.
- (−) Đổi vai trò hoặc khoá tài khoản chỉ có hiệu lực sau tối đa 15 phút. Với `ADMIN` bị khoá: chấp nhận ở bản 1.
- (−) Web phải xử lý tự refresh khi gặp 401, và chặn nhiều request refresh cùng lúc.
- **Xem lại khi:** cần thu hồi ngay lập tức (thêm danh sách chặn trong Redis), hoặc thêm ứng dụng di động.
