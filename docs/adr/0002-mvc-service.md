# ADR-0002: Kiến trúc API theo MVC + Service, chia thư mục theo tầng

- **Trạng thái:** Chấp nhận; điểm "chưa thêm tầng Repository" được thay bởi [ADR-0008](0008-tang-repository.md)
- **Ngày:** 2026-12-22
- **Story:** INF-03

## Bối cảnh

- Người làm muốn chia theo mô hình **MVC**.
- Web là SPA React, nên phần "View" nằm ở trình duyệt; API chỉ trả JSON.
- Phần khó nhất (đặt hàng, trừ kho, trạng thái đơn) cần được **test mà không cần HTTP**, và có thể dùng lại từ nơi khác (ví dụ job huỷ đơn quá hạn ở M5).
- Dự án có khoảng 6 nhóm tính năng ở bản 1.

## Các lựa chọn đã cân nhắc

1. **MVC thuần (route → controller → model):** đơn giản nhất. Nhược điểm: luật nghiệp vụ dồn vào controller ("fat controller"), gắn chặt với `req`/`res`, khó test và khó dùng lại.
2. **MVC + Service, chia thư mục theo tầng** (`controllers/`, `services/`, `models/`): giữ tinh thần MVC; nghiệp vụ nằm ở service, không biết tới HTTP. Nhược điểm: sửa một tính năng phải mở nhiều thư mục.
3. **MVC + Service, chia thư mục theo module** (`modules/order/{controller,service,routes}`): gom theo tính năng, dễ mở rộng. Nhược điểm: chưa cần với 6 nhóm tính năng; khó thấy "tầng" khi mới học.
4. **Hexagonal / Clean (ports and adapters):** domain tách hẳn khỏi Prisma. Nhược điểm: nhiều interface và lớp chuyển đổi; quá mức cần thiết với một dự án CRUD có vài luật nghiệp vụ khó (YAGNI).

## Quyết định

Chọn **phương án 2**:
- `routes → middlewares/controllers → services → models`, mũi tên một chiều ([03. Kiến trúc, mục 3.1](../03-architecture.md#31-quy-tắc-phụ-thuộc)).
- Controller: đọc request đã được validate, gọi **đúng một** hàm service, chọn status code. Không import Prisma.
- Service: luật nghiệp vụ và transaction. Không import Express.
- `models/`: hàm thuần và kiểu dữ liệu (Money, pricing, máy trạng thái đơn), không import Prisma.
- **Chưa thêm tầng Repository**: service gọi Prisma trực tiếp, và được kiểm chứng bằng integration test trên database thật.
- Quy tắc được kiểm tra tự động bằng `dependency-cruiser` trên CI (INF-05).

## Hệ quả

- (+) Luật khó nhất nằm trong `models/` (unit test, không cần database) và `services/` (integration test).
- (+) Quen thuộc, dễ giải thích trong phỏng vấn.
- (−) Service phụ thuộc trực tiếp vào Prisma: muốn unit test service thì phải mock Prisma, hoặc chấp nhận integration test.
- (−) Sửa một tính năng phải chạm vào 4–5 thư mục.
- **Xem lại khi:** có trên ~10 nhóm tính năng (chuyển sang phương án 3); hoặc thấy cần unit test service nhiều mà mock Prisma quá rườm rà (thêm Repository cho riêng service đó).
