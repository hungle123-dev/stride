# ADR-0023: Cache danh mục trên một Redis riêng

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** PERF-03

## Bối cảnh

Đo tải (docs/11, 2026-12-26) cho thấy hơn nửa thời gian của PostgreSQL là danh sách sản phẩm và bộ lọc: mọi khách hỏi cùng vài câu, kết quả ít đổi.

## Các lựa chọn đã cân nhắc

1. **Micro-cache ở Nginx:** không sửa code, nhưng không xoá được ngay khi nhân viên sửa giá (NFR-14).
2. **Cache trong bộ nhớ của API:** nhanh nhất, nhưng mỗi bản API một kho, sửa ở bản này bản kia không biết (NFR-15).
3. **Dùng chung Redis của hàng đợi:** không thêm service, nhưng hàng đợi cần `noeviction`, cache cần `allkeys-lru`; một Redis không đặt được cả hai.
4. **Redis thứ hai, cache-aside.**

## Quyết định

Chọn 4. Service `cache`: 64 MB, `allkeys-lru`, không ghi đĩa. API lưu phản hồi 200 của `GET /categories`, `/sports`, `/products`, `/products/facets`, `/products/:slug` trong 30 giây. Khoá chứa số phiên bản `catalog:v`; mọi lần ghi thành công ở route quản trị sản phẩm tăng số đó. `CACHE_URL` để trống thì không cache.

Không cache đánh giá, giỏ, đơn: khách phải thấy ngay việc mình vừa làm.

Bổ sung (2026-12-29):

- `/categories`, `/sports`, `/products/:slug` không nhận tham số nên khoá bỏ phần `?…`.
- Các request cùng trượt một khoá dùng chung một lần đọc database (một `Map` lời hứa trong tiến trình).
- `GET /drops` không lưu cả phản hồi, vì `now` phải đúng lúc trả. Mỗi tiến trình nhớ danh sách đợt 1 giây (`shareFor`), chỉ khi có `CACHE_URL`.

Bổ sung (2026-12-30): Nginx giữ thêm 2 giây các đường dẫn trên, các request cùng URL chưa có bản lưu thì chờ một request đi lấy. API chọn câu nào được giữ bằng `X-Accel-Expires`. Lý do chọn 1 lúc đầu vẫn đúng, nên 2 giây là trần: sửa giá xong khách thấy sau tối đa 2 giây. Request trúng ở Nginx không tính vào giới hạn mỗi IP và không có trong log API.

## Hệ quả

- (+) Cache hỏng thì đọc database, không lỗi.
- (−) Tồn kho đổi do đặt hoặc huỷ đơn hiện sau tối đa 30 giây; lúc đặt hàng vẫn kiểm tồn thật.
- (−) Thêm một service, khoảng 100 MB RAM.
- **Xem lại khi:** tỉ lệ trúng thấp (metric `catalog_cache_requests_total`).
