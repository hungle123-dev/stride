# 09. Lỗi đã gặp và bài học

Cửa hàng từng qua một đợt rà soát toàn bộ: **104 lỗi** (3 nặng, 26 trung bình, 75 nhỏ), đã sửa hết. Cộng thêm các lỗi lộ ra khi đo tải và khi chạy thật. Chương này chọn những lỗi dạy được điều gì đó, nhóm theo bài học.

## 1. Tiền: đừng tin thứ mình chưa kiểm

### Link thanh toán tự làm hỏng đơn (nặng)

Link trả tiền do Stride ký bằng cùng khoá với IPN. Lấy nguyên phần query của link đó gọi vào địa chỉ IPN: chữ ký **đúng**, số tiền đúng, chỉ thiếu mã kết quả. Code coi "không phải `00`" là thất bại và ghi giao dịch `FAILED`. IPN thành công thật đến sau bị bỏ qua.

**Sửa:** thiếu trường bắt buộc thì từ chối, không ghi gì.

**Bài học:** chữ ký đúng chỉ nói "người có khoá đã ký", không nói "đây là loại thông điệp mình đang đợi". Thiếu dữ liệu không được hiểu thành một kết quả.

### Mã 07 bị ghi là thất bại (nặng)

`07` nghĩa là **đã trừ tiền** nhưng bị nghi gian lận. Ghi `FAILED` thì khoản tiền rơi khỏi mọi danh sách, khách có thể trả lần nữa.

**Sửa:** thêm kết quả "nghi ngờ": giữ nguyên trạng thái, đánh dấu, chặn trả lại.

**Bài học:** kết quả từ hệ thống ngoài không chỉ có hai giá trị đúng/sai.

### Gõ "500.000" lưu thành 500 (nặng)

Ô số của trình duyệt coi dấu chấm là dấu thập phân.

**Bài học:** định dạng số theo vùng là chuyện của tiền, phải test bằng đúng cách người dùng gõ.

### Đơn COD không có trần

Đơn COD trừ kho ngay và không tự huỷ. Một tài khoản đặt liên tục là hút cạn kho.

**Sửa:** tối đa 5 đơn COD chờ xác nhận.

**Bài học:** mọi thứ giữ tài nguyên miễn phí đều cần trần.

## 2. Đồng thời: hai việc cùng lúc

| Lỗi | Sửa |
|---|---|
| Hai quản trị hạ quyền nhau cùng lúc, hệ thống không còn quản trị nào | Một khoá chung cho mọi thay đổi quyền quản trị |
| Hai người cùng lưu một sản phẩm, người sau đè người trước | Cột `version`, lệch thì `409` |
| Đăng xuất thiết bị đua với xoay token, phiên sống lại | Cả hai cùng khoá user |
| Email của một đơn tới sai thứ tự khi thử lại | Gửi lần lượt theo đơn |
| Gộp giỏ hai lần thì cộng dồn số lượng | Lấy số lớn hơn |

**Bài học:** khoá một dòng không bảo vệ được luật nói về **nhiều** dòng ("phải còn một quản trị"). Phải hỏi: hai request chạy xen kẽ thì luật nào vỡ?

## 3. Hỏng một phần

| Lỗi | Sửa |
|---|---|
| Redis chết lúc khởi động thì worker treo, không làm gì cả | Không chờ Redis khi khởi động; việc chỉ cần database chạy ngay |
| Kết nối database không có hạn chờ: một câu treo làm cả API đứng | Hạn cho mọi chỗ chờ |
| Tắt worker cắt ngang lúc gửi thư, khách nhận hai thư | Đợi job xong mới thoát |
| Thử lại email đặt lại mật khẩu làm chết link đã gửi | Token sinh ổn định từ id yêu cầu |
| Một bản dump tay che mất việc sao lưu tự động đã hỏng | Chỉ tính tuổi của bản tự động |
| Chạy lại dữ liệu mẫu trên production ghi đè tồn kho và giá | Seed không đè dữ liệu có sẵn |

**Bài học:** hỏi cho từng thứ phụ thuộc: nó chết, nó chậm, nó trả rác thì sao? Chậm thường tệ hơn chết.

## 4. Input lạ thành lỗi 500

Ký tự `NUL` trong chuỗi, số hay ngày ngoài tầm của PostgreSQL, chuỗi có nửa cặp surrogate, request sai định dạng HTTP, `%` `_` trong ô tìm kiếm.

**Bài học:** kiểm ở biên. 500 nghĩa là "lỗi của tôi"; lỗi của người gửi phải là 4xx, nếu không cảnh báo sẽ kêu oan.

## 5. Giao diện

| Lỗi | Bài học |
|---|---|
| Tải lại nền thất bại thì cả trang bị thay bằng câu lỗi | Có dữ liệu cũ thì giữ, chỉ báo nhỏ |
| Trình duyệt chặn lưu trữ thì cả site ra trang lỗi | `localStorage` có thể ném lỗi |
| Đổi tài khoản ở tab khác, request cũ gửi lại dưới tài khoản mới | Thử lại phải kiểm vẫn là người đó |
| Câu báo lỗi biến mất khi component tải lại | Trạng thái lỗi phải sống lâu hơn thứ gây ra nó |
| Focus nhảy về đầu trang sau khi đóng ngăn, đổi bộ lọc | Người dùng bàn phím mất chỗ đang đứng |
| Trang mở trước giờ mở bán không tự cập nhật | Trạng thái phụ thuộc thời gian cần tự hỏi lại |

## 6. Chỉ lộ ra khi chạy thật

| Gặp gì | Nguyên nhân | Sửa |
|---|---|---|
| 30 lỗi 500 lúc mở bán trên VPS, máy dev không có | Nginx hết file descriptor: VPS cho 1.024 | Đặt `worker_rlimit_nofile` |
| Đăng nhập dồn thì trả 500 | Hết giờ chờ kết nối ở câu đọc thường | Đổi sang 503 ở một chỗ chung |
| Tempo chết giữa buổi đo | Hết RAM được cấp | Tăng trần |
| Bộ đo đăng nhập toàn 429 | Trần theo IP mới thêm chặn chính k6 | Nới trong môi trường đo |
| 502 mỗi lần deploy | Container cũ tắt trước khi container mới sẵn sàng | Bật mới rồi mới tắt cũ |

**Bài học:** máy dev không giống máy thật. Đo trên máy thật, và đọc log của **mọi** tầng.

## 7. Còn đang mở

### Máy chủ không gọi được VNPay

Từ VPS, kết nối tới máy chủ sandbox của VNPay không thành, trong khi từ máy dev thì được. Hệ quả:

- `querydr` không chạy trên trang thật: đối soát chỉ ghi "không gọi được".
- Nếu một IPN mất, đơn quá hạn bị huỷ dù khách đã trả; phải xử lý tay.

Các phần dự định dựa trên `querydr` (hỏi cổng trước khi huỷ đơn, trước khi cho trả lại, hoàn tiền qua API, so sổ cuối ngày) **đã hoãn**.

### Khác

- Deploy còn gián đoạn 1–2 giây khi Nginx được tạo lại.
- Tìm kiếm chưa chịu lỗi gõ sai.
- Chưa có giám sát từ bên ngoài VPS: cả máy chết thì không có cảnh báo.

## Tự kiểm tra

1. Lỗi "link thanh toán tự làm hỏng đơn" có thể xảy ra với webhook khác không? Cần điều kiện gì?
2. Vì sao "phải còn một quản trị" không giải được bằng khoá dòng user đang sửa?
3. Vì sao "chậm" thường tệ hơn "chết"?
