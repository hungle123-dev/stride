# 09. Lộ trình

| Trạng thái | Cập nhật |
|---|---|
| Đã duyệt (M10 → M15 là đề xuất) | 2026-12-31 |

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
| M10 | Dữ liệu hành vi, kho phân tích | Phễu khớp bộ giả lập; doanh thu khớp `daily_sales` | Đề xuất |
| M11 | Tìm kiếm hiểu ý | nDCG@10 tăng ≥ 0,05; tìm tên và mã không kém đi | Đề xuất |
| M12 | Gợi ý nhập hàng theo size | Gần nhu cầu thật hơn trung bình 28 ngày | Đề xuất |
| M13 | Trợ lý chọn đồ | Không sản phẩm bịa, không giá sai | Đề xuất |
| M14 | Hỏi số liệu bằng tiếng Việt | ≥ 90% đúng số; ngoài phạm vi thì từ chối | Đề xuất |
| M15 | Agent nhập hàng, có người duyệt | Không tự đổi tồn kho; hơn cách không dùng mô hình | Đề xuất |

Thứ tự làm: M11 → M13 → M15, rồi M10 → M12 → M14. Chi tiết: [kế hoạch dữ liệu và AI](12-ke-hoach-du-lieu-va-ai.md).

## 2. Quy ước backlog

- **ID story:** `INF` hạ tầng, `CAT` danh mục, `AUTH` tài khoản, `CART` giỏ, `ORD` đơn, `ADM` quản trị, `PAY` thanh toán, `NTF` thông báo, `WEB`, `UI` giao diện, `REF` dọn code, `PERF` hiệu năng, `DAT` dữ liệu, `SRCH` tìm kiếm, `FCST` dự báo, `AST` trợ lý, `ASK` hỏi số liệu, `AGT` agent nhập hàng.
- Mỗi story là một issue và một PR; chỉ xong khi đạt [Definition of Done](07-test-plan.md#7-definition-of-done-cho-mỗi-story).
- Tiêu chí nghiệm thu của từng story nằm trong issue của nó trên GitHub.

## 3. Việc làm thêm sau các mốc

| Đợt | Nội dung |
|---|---|
| Giao diện | Stride Mono, rồi Studio: bộ component dùng chung (ADR-0015 → 0018), Bulletproof React (ADR-0016) |
| Cấu trúc API | Chia theo module (ADR-0019) |
| Sau bán hàng và quản trị | Trả hàng, mã giảm giá, phân quyền, nhật ký, xuất CSV, tải ảnh, xác thực hai lớp |
| Rà soát | 104 lỗi ([lỗi đáng nhớ](cau-chuyen-stride.md#123-lỗi-đáng-nhớ)); chuẩn hoá các use case |
| Học kỹ thuật | Sổ kho, cột `reserved`, đọc nhanh khi dữ liệu lớn, chịu tải, chạy nhiều bản ([câu chuyện tối ưu](cau-chuyen-stride.md#122-câu-chuyện-tối-ưu)) |

## 4. Còn để ngỏ

| Việc | Vì sao chưa làm |
|---|---|
| Hỏi VNPay từ máy chủ thật | Code đã đủ (đối soát, hỏi trước khi huỷ, so sổ cuối ngày) và chạy được ở máy dev; đo ngày 2027-01-02: VPS không kết nối được `sandbox.vnpayment.vn`, máy ở Việt Nam thì được, còn IPN từ VNPay về VPS vẫn tới. Cần xin VNPay mở IP của VPS; mở rồi thì xoá `PAYMENT_LOOKUP_GRACE=0s` khỏi `.env` ([cách làm](08-operations.md)) |
| Hoàn tiền qua API | Đang hoàn tay ở cổng rồi ghi nhận (BR-27) |
| Deploy không gián đoạn cả Nginx | Còn 1–2 giây khi tạo lại container |
| Giám sát từ ngoài VPS | Đã chọn UptimeRobot và mở `/readyz`; chờ chủ dự án tạo tài khoản và monitor |
| Ô màu tải ảnh cỡ lớn | LCP trang danh sách dao động quanh ngưỡng trên CI (PERF-15) |
| Prisma 8 | Bỏ lệnh `prisma generate` mà build, migration đang dựa vào. Xem lại khi bản 7 hết được vá hoặc có hướng dẫn chuyển |
| PostgreSQL 19 | Đổi bản lớn phải chuyển dữ liệu (`pg_dump` rồi khôi phục) và dừng trang. Xem lại khi cần tính năng mới, hoặc trước khi bản 17 hết hỗ trợ (11/2029) |
| Chuyển khoản VietQR | Chưa làm (PAY-07) |
