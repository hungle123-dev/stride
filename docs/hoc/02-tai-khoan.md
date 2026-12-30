# 02. Tài khoản: đăng nhập, giữ phiên, phân quyền

Ba câu hỏi: bạn là ai, bạn còn là bạn không, và bạn được làm gì.

Mã: [modules/account/](../../apps/api/src/modules/account/).

## 1. Hai loại token

| | Access token | Refresh token |
|---|---|---|
| Là gì | JWT có chữ ký | Chuỗi ngẫu nhiên, database giữ bản băm |
| Sống | 15 phút | 7 ngày, gia hạn mỗi lần dùng, tối đa 30 ngày |
| Ở đâu | Bộ nhớ của trang | Cookie `HttpOnly`, `Secure`, `SameSite=Strict` |
| Gửi bằng | Header `Authorization` | Cookie, chỉ tới `/api/v1/auth` |
| Thu hồi được | Không, đợi hết hạn | Được |

Access token kiểm bằng chữ ký nên không tốn truy vấn. Đổi lại không thu hồi được, nên phải ngắn hạn. Refresh token bù vào chỗ đó.

JavaScript không đọc được cookie `HttpOnly`, nên lỗ XSS không lấy được refresh token. Access token đi bằng header nên trang khác không lợi dụng được (chống CSRF). Riêng `/auth/refresh` và `/auth/logout` dùng cookie, nên kiểm thêm header `Origin`.

## 2. Đăng ký

1. Giới hạn 20 lần mỗi giờ cho một IP.
2. Tra email **trước** khi băm, để khỏi tốn một lần argon2 vô ích.
3. Một transaction: tạo user, ghi yêu cầu gửi link xác minh, mở phiên.
4. Hai người đăng ký cùng email lọt qua bước 2: `UNIQUE` trong database chặn người sau.

Vai trò luôn là `CUSTOMER`: không có đường nào đưa `role` từ request vào.

## 3. Đăng nhập

```ts
await guardAttempt(`login-ip:${ip}`, …)          // 100 lần / 15 phút / IP
await guardAttempt(`login:${email}:${ip}`, …)    // 5 lần / 15 phút / cặp
await guardAttempt(`login-email:${email}`, …)    // 100 lần / giờ / email
const user = await findUserByEmail(email)
const ok = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), password)
if (user === null || !ok) throw invalidCredentials()
await assertSecondFactor(user.id, code, now)
await clearLoginAttempts(email, ip)
return withUserLock(user.id, …)                  // đọc lại, rồi mở phiên
```

| Kỹ thuật | Chống cái gì |
|---|---|
| Đếm **trước** khi làm | Gửi hàng trăm request song song |
| Đếm theo cặp email + IP | Người lạ cố tình khoá tài khoản của bạn |
| Trần theo email | Dò từ nhiều máy |
| Trần theo IP | Một máy thử nhiều email |
| `dummyHash` khi email lạ | Đo thời gian để biết email nào đã đăng ký |
| Một câu lỗi chung | Cùng lý do |
| Đọc lại dưới khoá | Mật khẩu vừa đổi mà phiên vẫn mở bằng mật khẩu cũ |

IPv6 được gộp theo `/64`: một thuê bao có cả dải địa chỉ.

### 3.1. Băm mật khẩu

argon2id, 19 MiB bộ nhớ, 2 vòng. Chậm **có chủ đích**: lộ database thì dò mật khẩu rất tốn.

Mặt trái: mỗi lần băm ăn trọn một nhân CPU. Đăng nhập dồn dập làm người đang xem hàng chậm theo. Nên số lần băm chạy cùng lúc bị giới hạn ở `số nhân − 1`, hàng chờ 32, quá thì `503`. Số đo ở [08-cau-chuyen-toi-uu.md](08-cau-chuyen-toi-uu.md).

### 3.2. Xác thực hai lớp

Tự nguyện bật. Mã 6 số theo RFC 6238 (app xác thực), kèm 8 mã dự phòng.

- Khoá bí mật được **mã hoá** trong database (không băm được, vì phải đọc lại để tính mã). Khoá mã hoá nằm trong `.env`.
- Mỗi mã chỉ dùng một lần: lưu "bước thời gian" đã dùng, mã dự phòng dùng xong đánh dấu.
- Bật phải nhập đúng một mã (chắc app đã lưu khoá). Tắt cần cả mật khẩu lẫn mã.

## 4. Giữ phiên: xoay vòng refresh token

Mỗi lần làm mới, token cũ bị thu hồi và một token mới được cấp, cùng một **family** (một lần đăng nhập).

```mermaid
flowchart LR
    T1[token 1<br/>đã thu hồi] --> T2[token 2<br/>đã thu hồi] --> T3[token 3<br/>đang sống]
```

**Phát hiện bị trộm.** Ai đó gửi lại token 1. Nghĩa là có hai bên đang giữ token của cùng một phiên, không biết ai thật. Huỷ cả family: cả hai phải đăng nhập lại. Thiết bị khác không bị ảnh hưởng.

**Ân hạn 20 giây.** Hai tab cùng làm mới một lúc thì tab chậm gửi token vừa bị thay. Đó không phải trộm. Token vừa được thay còn đổi được thêm một lần trong 20 giây, với điều kiện phiên còn token sống (đã đăng xuất thì không).

```ts
const justReplaced = replacedById !== null && now - revokedAt <= 20_000
```

Việc xoay diễn ra trong khoá user. Đăng xuất cũng vậy, nên không có token đang xoay dở sống sót sau đăng xuất.

## 5. Link qua email: đặt lại mật khẩu, xác minh

- Trả lời **giống hệt** dù email có tồn tại hay không.
- Giới hạn theo email, quá thì im lặng.
- Request chỉ ghi "cần gửi link". Worker mới sinh token, ngay trước khi gửi. Database chỉ giữ bản băm.
- Token nằm sau dấu `#` trong link: trình duyệt không gửi phần này lên server, nên nó không vào log.
- Dùng một lần: kiểm lại và đánh dấu đã dùng dưới khoá.

Đặt lại mật khẩu xong: thu hồi **mọi** phiên, coi email đã xác minh, gửi thư báo mật khẩu vừa đổi, xoá bộ đếm đăng nhập để người vừa bị khoá vào được.

## 6. Phân quyền

Một bảng duy nhất ([role.ts](../../apps/api/src/shared/models/role.ts)):

| Quyền | Kho | Bán hàng | Quản trị |
|---|:-:|:-:|:-:|
| Xử lý đơn, trả hàng, sửa tồn | ✓ | | ✓ |
| Xem tồn | ✓ | ✓ | ✓ |
| Sản phẩm, mã giảm giá, đánh giá | | ✓ | ✓ |
| Ghi nhận hoàn tiền, báo cáo, nhật ký, người dùng | | | ✓ |

Kiểm tra hai lớp:

1. Cả nhánh `/admin` phải qua `authenticate` và `requireStaff`, gắn **một lần** trước mọi route. Không route nào quên được. Đường dẫn không tồn tại cũng trả 401/403, nên không dò được route nào có thật.
2. Từng route khai quyền cụ thể (`requirePermission`).

`requireStaff` đọc vai trò từ database, không tin vai trò trong token. Hạ quyền có hiệu lực ngay, không đợi 15 phút.

Web nhận danh sách quyền từ API để ẩn hiện nút. Ẩn nút chỉ cho đẹp, chặn thật ở server.

## 7. Giới hạn số request

Mỗi IP có trần số request mỗi phút cho toàn API (mặc định 300). Bộ đếm nằm ở Redis bằng một script Lua (đọc, mở cửa sổ, tăng là **một bước**). Redis hỏng thì mỗi tiến trình đếm trong bộ nhớ: kém chính xác nhưng cửa vẫn đóng.

## 8. Xoá tài khoản

Hỏi lại mật khẩu. Còn đơn đang chạy, yêu cầu trả hàng mở, hay tiền chờ hoàn thì từ chối. Nhân viên không tự xoá được.

Không xoá dòng user: **ẩn danh** nó, xoá địa chỉ, giỏ, yêu thích, phiên, link. Đơn hàng được giữ vì là chứng từ mua bán.

## Tự kiểm tra

1. Access token bị lộ thì kẻ gian làm được gì, trong bao lâu?
2. Vì sao phải huỷ cả family khi thấy token cũ, thay vì chỉ từ chối?
3. Bỏ `dummyHash` thì lộ thông tin gì, bằng cách nào?
4. Vì sao khoá bí mật TOTP mã hoá còn mật khẩu thì băm?
