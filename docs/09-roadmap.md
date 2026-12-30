# 09. Lộ trình

| Trạng thái | Cập nhật |
|---|---|
| Đã duyệt | 2026-12-30 |

**Mốc hiện tại:** M9

Đổi dòng trên khi bắt đầu mốc mới. `pnpm trace` dựa vào nó để biết yêu cầu nào đã tới hạn phải có test.

## 1. Các mốc

Mỗi mốc kết thúc bằng một bản chạy được, demo được.

| Mốc | Nội dung | Điều kiện hoàn thành | Trạng thái |
|---|---|---|---|
| M0 | Tài liệu, khung dự án, CI | `pnpm dev` chạy được; CI xanh | Xong |
| M1 | Danh mục | Lọc, sắp xếp, tìm kiếm, trang chi tiết; TC-CAT-* đạt | Xong |
| M2 | Tài khoản | Đăng ký, đăng nhập, xoay token, rate limit; TC-SEC-03 → 06 đạt | Xong |
| M3 | Giỏ hàng và đặt hàng | NFR-02, NFR-03 đạt; TC-ORD-* đạt | Xong |
| M4 | Quản trị và trạng thái đơn | Luồng E2E chính; TC-ST-* đạt | Xong |
| M4.5 | Trang chủ kiểu cửa hàng | NFR-07, NFR-11 | Xong |
| M5 | VNPay sandbox, email qua hàng đợi, metrics | IPN trùng hay trễ không làm sai trạng thái (NFR-12) | Xong |
| M6 | Docker, CI/CD, deploy VPS | Gộp vào `main` thì tự deploy; backup khôi phục thử được | Xong |
| M7 | Hiệu năng, yêu thích, đánh giá | NFR-01 đạt trên VPS; mỗi thành phần thêm vào có số đo | Xong |
| M8 | Đợt mở bán giới hạn | 1.000 người tranh 100 đôi: đúng 100 đơn, không 5xx | Xong |
| M9 | Diễn tập sự cố, portfolio | README có demo, sơ đồ, số liệu tải | Đang làm |

## 2. Quy ước backlog

- **ID story:** `INF` hạ tầng, `CAT` danh mục, `AUTH` tài khoản, `CART` giỏ, `ORD` đơn, `ADM` quản trị, `PAY` thanh toán, `NTF` thông báo, `WEB`, `UI` giao diện, `REF` dọn code, `PERF` hiệu năng.
- Mỗi story là một issue và một PR; chỉ xong khi đạt [Definition of Done](07-test-plan.md#7-definition-of-done-cho-mỗi-story).
- Tiêu chí nghiệm thu của từng story nằm trong issue của nó trên GitHub.

## 3. Việc làm thêm sau các mốc

| Đợt | Nội dung |
|---|---|
| Giao diện | Stride Mono, rồi Studio: bộ component dùng chung (ADR-0015 → 0018), Bulletproof React (ADR-0016) |
| Cấu trúc API | Chia theo module (ADR-0019) |
| Sau bán hàng và quản trị | Trả hàng, mã giảm giá, phân quyền, nhật ký, xuất CSV, tải ảnh, xác thực hai lớp |
| Rà soát | 104 lỗi ([lỗi đáng nhớ](cau-chuyen-stride.md#113-lỗi-đáng-nhớ)); chuẩn hoá các use case |
| Học kỹ thuật | Sổ kho, cột `reserved`, đọc nhanh khi dữ liệu lớn, chịu tải, chạy nhiều bản ([câu chuyện tối ưu](cau-chuyen-stride.md#112-câu-chuyện-tối-ưu)) |

## 4. Còn để ngỏ

| Việc | Vì sao chưa làm |
|---|---|
| Hỏi VNPay trước khi huỷ đơn hay cho trả lại; hoàn tiền qua API; so sổ cuối ngày | Máy chủ chưa gọi được VNPay sandbox |
| Deploy không gián đoạn cả Nginx | Còn 1–2 giây khi tạo lại container |
| Giám sát từ ngoài VPS | Chưa chọn dịch vụ |
| Tìm kiếm chịu lỗi gõ sai | Chưa cần |
| Chuyển khoản VietQR | Chưa làm (PAY-07) |
