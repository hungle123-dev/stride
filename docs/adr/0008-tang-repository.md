# ADR-0008: Tách tầng Repository khỏi Service

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-22
- **Story:** #32 (trước CAT-03)

## Bối cảnh

- [ADR-0002](0002-mvc-service.md) để service gọi Prisma trực tiếp và hẹn xem lại khi cần.
- Từ CAT-03, danh sách sản phẩm cần SQL thô: CTE đệ quy cho danh mục con, `&&` trên mảng màu, `LEFT JOIN LATERAL` lấy ảnh đầu. Câu SQL này dùng chung cho danh sách và facets (CAT-07).
- Để SQL trong service thì một file vừa điều phối (kiểm tra luật, gọi hàm thuần, dựng phản hồi) vừa lo cách đọc bảng. Đọc service phải lội qua SQL mới thấy luật nghiệp vụ.
- M3 có đặt hàng: trừ kho có điều kiện, ghi đơn, ghi idempotency key, tất cả trong một transaction.

## Các lựa chọn đã cân nhắc

1. **Giữ như ADR-0002**, SQL nằm trong service: ít file nhất. Nhược điểm: service lẫn hai việc, đúng điều vừa nêu.
2. **Repository mỏng dạng hàm** (`repositories/*.repository.ts`): mỗi hàm là một truy vấn có tên (`findProductCards`, `countProducts`), trả dữ liệu thuần. Service gọi repository và models. Nhược điểm: thêm một tầng, thêm file.
3. **Repository dạng interface + class, tiêm phụ thuộc** (ports and adapters): service nhận interface, dễ thay bằng bản giả. Nhược điểm: nhiều mã khung; dự án vẫn test service bằng PostgreSQL thật nên ít khi cần bản giả.

## Quyết định

Chọn **phương án 2**:

- `routes → controllers → services → repositories → utils/prisma`; `services` và `repositories` đều được dùng `models/`.
- **Repository:** chỉ đọc ghi dữ liệu. Mỗi hàm một truy vấn, tên nói rõ việc nó làm, trả kiểu thuần (không trả đối tượng Prisma ra ngoài khi có thể). Không có luật nghiệp vụ, không gọi service, không biết HTTP.
- **Service:** điều phối, luật nghiệp vụ, quyết định ranh giới transaction. Không import `utils/prisma` hay `generated/`.
- **Transaction:** repository nhận tham số `db` (mặc định là client chung); service mở transaction bằng `runInTransaction` trong `repositories/transaction.repository.ts` rồi truyền `tx` vào từng hàm repository. Transaction đầu tiên là xoay vòng refresh token (AUTH-04).
- Chỉ `utils/prisma.ts` và `repositories/` được import Prisma Client; chỉ `services/` được import `repositories/`. Kiểm tra bằng `dependency-cruiser` và `ls-lint` (hậu tố `.repository.ts`).

## Hệ quả

- (+) Service đọc như kịch bản nghiệp vụ; SQL có tên và nằm một chỗ, dùng lại được giữa danh sách và facets.
- (+) Muốn unit test một service thì mock vài hàm repository, không phải mock Prisma.
- (−) Thêm một thư mục và một bước gọi; truy vấn đơn giản (`findMany` một bảng) cũng phải qua repository.
- (−) Coverage NFR-08 đo thêm `repositories/`; repository được kiểm chứng bằng integration test trên database thật.
- **Xem lại khi:** cần đổi nguồn dữ liệu cho một phần (ví dụ tìm kiếm sang engine riêng ở M7) thì cân nhắc phương án 3 cho riêng phần đó.
