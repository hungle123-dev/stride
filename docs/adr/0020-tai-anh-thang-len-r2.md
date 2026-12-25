# ADR-0020: Ảnh sản phẩm tải thẳng từ trình duyệt lên Cloudflare R2

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-25
- **Story:** ADM-14

## Bối cảnh

Nhân viên phải dán địa chỉ ảnh đã để sẵn ở nơi khác. Cần một chỗ lưu ảnh và cách đưa file lên.

## Các lựa chọn đã cân nhắc

1. **API nhận file rồi ghi vào đĩa VPS**: không cần dịch vụ ngoài, nhưng API phải xử lý multipart, ảnh chiếm đĩa và mất theo VPS, sao lưu phức tạp hơn.
2. **API nhận file rồi chuyển lên R2**: giữ được một nguồn, nhưng file đi qua API hai lần và cần giới hạn body riêng.
3. **Link ký sẵn, trình duyệt PUT thẳng lên R2**: API chỉ ký, không chạm byte nào; cần CORS cho bucket và nới CSP `connect-src`.

## Quyết định

Chọn **phương án 3**. Link sống 5 phút; `Content-Type` và `Content-Length` nằm trong chữ ký nên không dùng được cho file khác loại hay lớn hơn đã khai. Chỉ nhận webp, jpeg, png, tối đa 2 MB; tên file ngẫu nhiên. Ký bằng `aws4fetch` (vài KB) thay vì AWS SDK. Thiếu cấu hình thì tính năng tắt, ô dán URL vẫn dùng được.

## Hệ quả

- (+) Ảnh không nằm trên VPS; API không cần xử lý file.
- (−) Thêm một dịch vụ phải cấu hình (bucket, khoá, CORS, tên miền công khai).
- (−) API không đọc được nội dung file: loại file là do trình duyệt khai. Chấp nhận vì chỉ nhân viên tải được và ảnh phục vụ từ tên miền riêng.
- File tải lên rồi không lưu vào sản phẩm sẽ nằm lại trong bucket; chưa dọn.
