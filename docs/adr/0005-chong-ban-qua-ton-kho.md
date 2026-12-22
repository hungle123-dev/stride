# ADR-0005: Chống bán quá tồn kho bằng UPDATE có điều kiện trong transaction

- **Trạng thái:** Chấp nhận. TC-ORD-05 đạt ở ORD-02 (#85), TC-ORD-04 đạt 20/20 lần trên CI ở ORD-04 (#89)
- **Ngày:** 2026-12-22
- **Story:** ORD-02 (M3)

## Bối cảnh

- Rào chắn số 1 của PRD: **không bao giờ bán quá tồn kho** (BR-03, NFR-02).
- Một đơn có tối đa 20 dòng; phải trừ kho **tất cả hoặc không** (BR-05).
- Cách ngây thơ "đọc `stock` → kiểm tra trong code → ghi `stock - q`" có race condition: hai request cùng đọc `stock = 1`, cả hai đều thấy đủ, cả hai đều ghi. Kết quả là hai đơn cho một món hàng (lost update, bài G0.15, G4.06).
- Ngoài đặt hàng, tồn kho còn được sửa bởi nhân viên (kiểm kho) và khi huỷ đơn (cộng lại).
- Ở bản 1, số người tranh một SKU là thấp. Ở M8 (drop) sẽ là hàng trăm người.

## Các lựa chọn đã cân nhắc

1. **UPDATE có điều kiện:** `UPDATE skus SET stock = stock - q WHERE id = ? AND stock >= q`, kiểm tra số dòng bị ảnh hưởng. Database khoá dòng trong lúc cập nhật. Ưu điểm: một câu lệnh, không cần thử lại, không có cửa sổ race. Nhược điểm: chỉ biết "không đủ", không biết còn bao nhiêu (phải đọc thêm một lần khi lỗi).
2. **Khoá bi quan** (`SELECT … FOR UPDATE` rồi kiểm tra và ghi): rõ ràng, đọc được số tồn chính xác. Nhược điểm: hai lượt đi về database cho mỗi SKU; giữ khoá lâu hơn.
3. **Khoá lạc quan** (`WHERE version = ?`, lỗi thì thử lại): không giữ khoá. Nhược điểm: khi nhiều người tranh, phần lớn phải thử lại, tốn tài nguyên; **sai về ý nghĩa**: còn 10 cái mà 2 người mua 1 cái vẫn bị xung đột.
4. **Isolation `SERIALIZABLE`:** database tự phát hiện xung đột. Nhược điểm: phải thử lại khi lỗi serialization; khó suy luận khi có nhiều bảng.
5. **Giữ hàng trong Redis** (`DECRBY` nguyên tử): rất nhanh. Nhược điểm: hai nguồn sự thật (Redis và PostgreSQL) cần đồng bộ; thêm hạ tầng ngay bản 1.
6. **Chỉ dựa vào `CHECK (stock >= 0)`:** câu UPDATE vi phạm thì lỗi. Ưu điểm: đơn giản. Nhược điểm: phải phân biệt lỗi ràng buộc với các lỗi khác. Dùng làm **lưới an toàn**, không dùng làm cơ chế chính.

## Quyết định

- **Đặt hàng:** phương án 1, trong `prisma.$transaction`, mỗi SKU một câu, **sắp theo `sku.id` tăng dần** để không có deadlock khi hai đơn chứa cùng các SKU theo thứ tự khác nhau. Có SKU nào 0 dòng → `ROLLBACK` cả đơn, đọc lại tồn kho các SKU lỗi để báo `OUT_OF_STOCK` kèm số còn lại.
- **Nhân viên đặt tồn kho:** phương án 3 (khoá lạc quan theo `version`), vì đây là **ghi đè** một giá trị người đó đã nhìn thấy. Nếu trong lúc đó có đơn vừa trừ kho, nhân viên phải thấy con số mới chứ không được ghi đè mất (FR-ADM-03).
- **Huỷ đơn:** `UPDATE skus SET stock = stock + q, version = version + 1` trong cùng transaction với đổi trạng thái (BR-09).
- **Mọi** thay đổi `stock` đều tăng `version`.
- Giữ `CHECK (stock >= 0)` làm lưới an toàn cuối cùng.
- Isolation mặc định `READ COMMITTED`.

## Hệ quả

- (+) Đúng dưới tải đồng thời mà không cần thử lại; chỉ dùng PostgreSQL.
- (+) Cùng một bài học ở hai dạng: UPDATE có điều kiện (trừ kho) và khoá lạc quan (ghi đè), mỗi cái dùng đúng chỗ.
- (−) Mọi đơn chứa cùng một SKU "nóng" phải xếp hàng lần lượt trên khoá của dòng đó. Ổn với bản 1; ở M8 (drop) có thể thành nút cổ chai.
- **Xem lại khi:** load test M8 cho thấy p99 của `POST /orders` > 1 giây do tranh khoá. Khi đó cân nhắc hàng đợi vào cửa hoặc giữ hàng bằng Redis (phương án 5), với PostgreSQL vẫn là nguồn sự thật.
