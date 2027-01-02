# Một tuần ở Stride

Stride là một cửa hàng đồ thể thao trực tuyến. Tài liệu này đi theo một tuần của cửa hàng, từ lúc chưa có món hàng nào tới lúc 1.000 người tranh nhau 100 đôi giày. Đi hết tuần là đi qua đủ **50 use case** của hệ thống.

Mục tiêu khi đọc xong: bạn kể lại được mỗi luồng bằng lời, mở đúng file code, và giải thích được vì sao code viết như vậy.

## Cách đọc

Mỗi use case đi theo đúng một khuôn. Phần nào không cần thì bỏ.

| Mục | Trả lời câu hỏi | Nên đọc |
|---|---|---|
| **Bản đồ** (bảng ngay dưới tên) | API nào, mở file nào, dùng kỹ thuật gì? | Liếc qua, quay lại khi mở code |
| **Tình huống** | Ai muốn làm gì? | Luôn đọc |
| **Luồng** | Từ lúc bấm tới lúc thấy kết quả, chuyện gì xảy ra? | Luôn đọc, đọc trước code |
| **Đọc code** | Mỗi bước nằm ở dòng nào? | Sau khi đã hiểu luồng |
| **Khi trục trặc** | Sai thì hệ thống làm gì? | Luôn đọc |
| **Vì sao** | Sao không làm cách đơn giản hơn? | Phần đáng học nhất |
| **Database** | SQL nào chạy, theo thứ tự nào? | Khi muốn đào sâu |

**Đọc bảng Bản đồ thế nào.** Dòng **Code API** đi từ trái sang phải đúng thứ tự một request chạy qua; đường dẫn tính từ `apps/api/src/modules/<tên module>/`. Dòng **Code web** tính từ `apps/web/src/`. Dòng **Kỹ thuật** dẫn tới bài giảng riêng của kỹ thuật đó ở [chương 11](#11-cẩm-nang-kỹ-thuật).

Ba lượt đọc gợi ý:

1. **Hiểu chuyện:** đọc chương 0, rồi với mỗi use case chỉ đọc Tình huống, Luồng, Khi trục trặc.
2. **Hiểu code:** mở file theo Bản đồ, đặt cạnh phần Đọc code.
3. **Hiểu sâu:** đọc Vì sao, Database, và bài kỹ thuật tương ứng ở chương 11.

Lần đọc đầu, bạn có thể bỏ qua mọi mục **Database**. Trong code, dấu `…` là chỗ lược bớt, còn ①②③ trỏ tới lời giải thích ngay bên dưới.

### Lộ trình 12 bài

Đọc thẳng từ đầu tới cuối thì dài. Bảng này gom tài liệu thành 12 buổi học, mỗi buổi có một câu phải trả lời được bằng lời của mình trước khi sang buổi sau.

| Bài | Đọc | Trả lời được câu này là xong |
|---|---|---|
| 1. Bản đồ hệ thống | [0.1](#01-ai-nói-chuyện-với-ai), [0.9](#09-một-đơn-hàng-đi-hết-hệ-thống) | Redis chết thì khách còn mua được không? |
| 2. Các tầng code | [0.2](#02-một-request-đi-qua-những-tầng-nào), [0.5](#05-theo-chân-một-request-thật) | Vì sao service không được biết HTTP? |
| 3. Database | [0.3](#03-bảy-khái-niệm-sẽ-gặp-suốt-câu-chuyện), [0.4](#04-database-các-bảng-và-lưới-an-toàn), UC-05 | Khoá dòng và `version` khác nhau ở đâu? |
| 4. Dạo hàng và cache | UC-07, 08, 47 | Đổi giá xong, bản cache cũ biến đi bằng cách nào? |
| 5. Đăng nhập | UC-11, 12, 13 | Vì sao đếm lượt trước khi kiểm mật khẩu? |
| 6. **Đặt hàng** | UC-18, 19, 20 | Hai người, một đôi: dòng lệnh nào quyết định? |
| 7. Trả tiền | UC-21 → 24 | IPN tới hai lần, tới trễ, không tới thì sao? |
| 8. Email | UC-25 | Vì sao không gửi thư ngay trong lúc đặt hàng? |
| 9. Vòng đời đơn | UC-27 → 32, 37, 38 | `stock` và `reserved` đổi thế nào ở mỗi bước? |
| 10. Mở bán | UC-43, 45 | Vì sao cho ít người vào một lúc lại nhanh hơn? |
| 11. Vận hành | UC-46, 48, 49, 50 | Khách đọc một mã lỗi, bạn tìm nguyên nhân ra sao? |
| 12. Ôn tập | [Chương 12](#12-rút-lại) | Mười câu ở [12.5](#125-tự-kiểm-tra) |

Chỉ có một buổi thì học bài 6: gần hết kỹ thuật khó nằm ở đó.

### Xem nhanh bằng hình

53 sơ đồ đi từ toàn cảnh tới từng luồng, use case nào cũng có hình. Muốn lướt một mạch và phóng to, tải [`so-do/index.html`](so-do/index.html) về rồi mở bằng trình duyệt: mọi hình nằm sẵn trong một file đó, kèm kỹ thuật và đoạn code thật của từng luồng.

Màu đỏ là chỗ nên nhìn trước, màu xanh là thứ nằm ngoài máy chủ hoặc đi qua Internet, nét đứt là việc chạy nền, câu trả lời hoặc nhánh hỏng.

| Nhóm | Sơ đồ | Giải thích ở |
|---|---|---|
| Toàn cảnh | 01. [Ai nói chuyện với ai](so-do/hinh/01-tong-the.svg) | [0.1](#01-ai-nói-chuyện-với-ai) |
|  | 02. [Một request đi qua những tầng nào](so-do/hinh/02-tang-code.svg) | [0.2](#02-một-request-đi-qua-những-tầng-nào) |
|  | 03. [Module nào dùng module nào](so-do/hinh/03-module.svg) | [0.2](#02-một-request-đi-qua-những-tầng-nào) |
|  | 04. [Các bảng chính](so-do/hinh/04-database.svg) | [0.4](#04-database-các-bảng-và-lưới-an-toàn) |
|  | 05. [Phía trình duyệt: dữ liệu nằm ở đâu](so-do/hinh/05-phia-web.svg) | [0.8](#08-phía-trình-duyệt) |
| Chuẩn bị cửa hàng | 06. [Ba lớp kiểm quyền](so-do/hinh/06-phan-quyen.svg) | [UC-01](#uc-01-phân-quyền-nhân-viên), [UC-41](#uc-41-đổi-vai-trò-khoá-tài-khoản) |
|  | 07. [Danh mục: tối đa hai cấp](so-do/hinh/07-danh-muc.svg) | [UC-02](#uc-02-danh-mục-và-môn-thể-thao) |
|  | 08. [Tạo sản phẩm, phối màu, size](so-do/hinh/08-tao-san-pham.svg) | [UC-03](#uc-03-tạo-sản-phẩm-phối-màu-size) |
|  | 09. [Tải ảnh sản phẩm](so-do/hinh/09-tai-anh.svg) | [UC-04](#uc-04-tải-ảnh-sản-phẩm) |
|  | 10. [Nhập tồn khi có người vừa mua](so-do/hinh/10-nhap-ton.svg) | [UC-05](#uc-05-xem-và-nhập-tồn-kho) |
|  | 11. [Tạo và sửa mã giảm giá](so-do/hinh/11-ma-giam-gia.svg) | [UC-06](#uc-06-tạo-mã-giảm-giá) |
| Khách vào cửa hàng | 12. [Lọc, sắp xếp và phân trang](so-do/hinh/12-loc-san-pham.svg) | [UC-07](#uc-07-xem-danh-sách-lọc-sắp-xếp) |
|  | 13. [Tìm kiếm trong ba bước](so-do/hinh/13-tim-kiem.svg) | [UC-08](#uc-08-tìm-kiếm) |
|  | 14. [Trang chi tiết sản phẩm](so-do/hinh/14-chi-tiet-san-pham.svg) | [UC-09](#uc-09-xem-chi-tiết-sản-phẩm) |
|  | 15. [Giỏ khi chưa đăng nhập](so-do/hinh/15-gio-tam.svg) | [UC-10](#uc-10-bỏ-vào-giỏ-khi-chưa-đăng-nhập) |
|  | 16. [Đăng ký và xác minh email](so-do/hinh/16-dang-ky.svg) | [UC-11](#uc-11-đăng-ký-và-xác-minh-email) |
|  | 17. [Đăng nhập](so-do/hinh/17-dang-nhap.svg) | [UC-12](#uc-12-đăng-nhập) |
|  | 18. [Giữ phiên và phát hiện trộm token](so-do/hinh/18-lam-moi-token.svg) | [UC-13](#uc-13-giữ-phiên-và-đăng-xuất) |
|  | 19. [Quên mật khẩu](so-do/hinh/19-quen-mat-khau.svg) | [UC-14](#uc-14-quên-mật-khẩu) |
|  | 20. [Trang tài khoản: việc nào cần gì](so-do/hinh/20-tai-khoan.svg) | [UC-15](#uc-15-hồ-sơ-mật-khẩu-thiết-bị-xoá-tài-khoản) |
|  | 21. [Giỏ tạm nhập vào tài khoản](so-do/hinh/21-gio-hang.svg) | [UC-16](#uc-16-gộp-giỏ-tạm-vào-tài-khoản) |
|  | 22. [Sổ địa chỉ](so-do/hinh/22-so-dia-chi.svg) | [UC-17](#uc-17-sổ-địa-chỉ) |
|  | 23. [Sửa giỏ hàng](so-do/hinh/23-sua-gio.svg) | [UC-18](#uc-18-xem-sửa-giỏ) |
| Mua và trả tiền | 24. [Một đơn hàng đi hết hệ thống](so-do/hinh/24-don-hang.svg) | [0.9](#09-một-đơn-hàng-đi-hết-hệ-thống) |
|  | 25. [Báo giá và mã giảm giá](so-do/hinh/25-bao-gia.svg) | [UC-19](#uc-19-báo-giá-và-dùng-mã) |
|  | 26. [Đặt hàng: mọi việc trong một transaction](so-do/hinh/26-dat-hang.svg) | [UC-20](#uc-20-đặt-hàng) |
|  | 27. [Thanh toán VNPay, kể cả khi IPN mất](so-do/hinh/27-vnpay.svg) | [UC-21](#uc-21-thanh-toán-qua-vnpay), [UC-24](#uc-24-đối-soát-khi-ipn-không-tới) |
|  | 28. [Trạng thái một lần trả tiền](so-do/hinh/28-trang-thai-giao-dich.svg) | [UC-21](#uc-21-thanh-toán-qua-vnpay) |
|  | 29. [Thanh toán lại](so-do/hinh/29-thanh-toan-lai.svg) | [UC-22](#uc-22-thanh-toán-lại) |
|  | 30. [Gửi email bằng outbox](so-do/hinh/30-outbox.svg) | [UC-25](#uc-25-gửi-email) |
|  | 31. [Đơn cũ đọc từ bản chụp](so-do/hinh/31-xem-don.svg) | [UC-26](#uc-26-xem-đơn-của-mình) |
| Giao hàng | 32. [Máy trạng thái đơn hàng](so-do/hinh/32-trang-thai-don.svg) | [Chương 6](#máy-trạng-thái-đơn-hàng) |
|  | 33. [Một đôi giày qua hai con số](so-do/hinh/33-ton-kho.svg) | [Chương 6](#máy-trạng-thái-đơn-hàng) |
|  | 34. [Mỗi bước xử lý đơn đổi những gì](so-do/hinh/34-xu-ly-don.svg) | [UC-27](#uc-27-tìm-và-xác-nhận-đơn), [UC-28](#uc-28-giao-cho-vận-chuyển-sửa-mã-vận-đơn), [UC-29](#uc-29-giao-thành-công), [UC-30](#uc-30-khách-tự-huỷ-đơn), [UC-31](#uc-31-nhân-viên-huỷ-giao-thất-bại), [UC-23](#uc-23-tự-huỷ-đơn-quá-hạn) |
|  | 35. [Ghi nhận hoàn tiền](so-do/hinh/35-hoan-tien.svg) | [UC-32](#uc-32-ghi-nhận-hoàn-tiền) |
| Sau khi mua | 36. [Yêu thích](so-do/hinh/36-yeu-thich.svg) | [UC-33](#uc-33-yêu-thích) |
|  | 37. [Báo khi có hàng lại](so-do/hinh/37-bao-co-hang.svg) | [UC-34](#uc-34-báo-khi-có-hàng) |
|  | 38. [Viết đánh giá](so-do/hinh/38-viet-danh-gia.svg) | [UC-35](#uc-35-viết-đánh-giá) |
|  | 39. [Ẩn một đánh giá thì điểm đổi thế nào](so-do/hinh/39-an-danh-gia.svg) | [UC-36](#uc-36-ẩn-đánh-giá) |
|  | 40. [Khách xin trả hàng](so-do/hinh/40-yeu-cau-tra.svg) | [UC-37](#uc-37-yêu-cầu-đổi-trả) |
|  | 41. [Đổi trả và hoàn tiền](so-do/hinh/41-doi-tra.svg) | [UC-38](#uc-38-xử-lý-đổi-trả) |
| Quản trị | 42. [Doanh thu: ngày đã qua không đổi nữa](so-do/hinh/42-doanh-thu.svg) | [UC-39](#uc-39-doanh-thu-và-việc-cần-làm) |
|  | 43. [Xuất CSV từng lô](so-do/hinh/43-xuat-csv.svg) | [UC-40](#uc-40-xuất-csv) |
|  | 44. [Nhật ký: chỉ thêm, không sửa](so-do/hinh/44-nhat-ky.svg) | [UC-42](#uc-42-xem-nhật-ký) |
| Mở bán giới hạn | 45. [Đặt lịch mở bán: thế nào là chồng giờ](so-do/hinh/45-lich-mo-ban.svg) | [UC-43](#uc-43-đặt-lịch-mở-bán) |
|  | 46. [Đếm ngược theo giờ của server](so-do/hinh/46-dem-nguoc.svg) | [UC-44](#uc-44-xem-đợt-mở-bán-đếm-ngược) |
|  | 47. [1.000 người, 100 đôi](so-do/hinh/47-mo-ban.svg) | [UC-45](#uc-45-mua-ngay) |
| Hậu trường | 48. [Worker làm gì, bao lâu một lần](so-do/hinh/48-viec-nen.svg) | [UC-23](#uc-23-tự-huỷ-đơn-quá-hạn), [UC-24](#uc-24-đối-soát-khi-ipn-không-tới), [UC-25](#uc-25-gửi-email), [UC-34](#uc-34-báo-khi-có-hàng) |
|  | 49. [Giới hạn số lần gọi](so-do/hinh/49-gioi-han.svg) | [UC-46](#uc-46-giới-hạn-số-lần-gọi) |
|  | 50. [Các lớp cache của danh mục](so-do/hinh/50-cache.svg) | [UC-47](#uc-47-cache-danh-mục) |
|  | 51. [Theo dõi và cảnh báo](so-do/hinh/51-theo-doi.svg) | [UC-48](#uc-48-theo-dõi-và-cảnh-báo) |
|  | 52. [Ba bản sao lưu, ba loại sự cố](so-do/hinh/52-sao-luu.svg) | [UC-49](#uc-49-sao-lưu) |
|  | 53. [Đưa bản mới lên mà khách không biết](so-do/hinh/53-deploy.svg) | [UC-50](#uc-50-đưa-bản-mới-lên) |

### Bản đồ 50 use case

![Bản đồ 50 use case](so-do/hinh/00-ban-do-use-case.svg)

| Ai | Use case |
|---|---|
| Khách chưa đăng nhập | [07 Xem danh sách, lọc, sắp xếp](#uc-07-xem-danh-sách-lọc-sắp-xếp) · [08 Tìm kiếm](#uc-08-tìm-kiếm) · [09 Xem chi tiết sản phẩm](#uc-09-xem-chi-tiết-sản-phẩm) · [10 Bỏ vào giỏ khi chưa đăng nhập](#uc-10-bỏ-vào-giỏ-khi-chưa-đăng-nhập) · [11 Đăng ký và xác minh email](#uc-11-đăng-ký-và-xác-minh-email) · [12 Đăng nhập](#uc-12-đăng-nhập) · [14 Quên mật khẩu](#uc-14-quên-mật-khẩu) · [44 Xem đợt mở bán, đếm ngược](#uc-44-xem-đợt-mở-bán-đếm-ngược) |
| Hệ thống | [23 Tự huỷ đơn quá hạn](#uc-23-tự-huỷ-đơn-quá-hạn) · [24 Đối soát: khi IPN không tới](#uc-24-đối-soát-khi-ipn-không-tới) · [25 Gửi email](#uc-25-gửi-email) · [46 Giới hạn số lần gọi](#uc-46-giới-hạn-số-lần-gọi) · [47 Cache danh mục](#uc-47-cache-danh-mục) · [48 Theo dõi và cảnh báo](#uc-48-theo-dõi-và-cảnh-báo) · [49 Sao lưu](#uc-49-sao-lưu) · [50 Đưa bản mới lên](#uc-50-đưa-bản-mới-lên) |
| Khách có tài khoản | [13 Giữ phiên và đăng xuất](#uc-13-giữ-phiên-và-đăng-xuất) · [15 Hồ sơ, mật khẩu, thiết bị, xoá tài khoản](#uc-15-hồ-sơ-mật-khẩu-thiết-bị-xoá-tài-khoản) · [16 Gộp giỏ tạm vào tài khoản](#uc-16-gộp-giỏ-tạm-vào-tài-khoản) · [17 Sổ địa chỉ](#uc-17-sổ-địa-chỉ) · [18 Xem, sửa giỏ](#uc-18-xem-sửa-giỏ) · [19 Báo giá và dùng mã](#uc-19-báo-giá-và-dùng-mã) · [20 Đặt hàng](#uc-20-đặt-hàng) · [21 Thanh toán qua VNPay](#uc-21-thanh-toán-qua-vnpay) · [22 Thanh toán lại](#uc-22-thanh-toán-lại) · [26 Xem đơn của mình](#uc-26-xem-đơn-của-mình) · [30 Khách tự huỷ đơn](#uc-30-khách-tự-huỷ-đơn) · [33 Yêu thích](#uc-33-yêu-thích) · [34 Báo khi có hàng](#uc-34-báo-khi-có-hàng) · [35 Viết đánh giá](#uc-35-viết-đánh-giá) · [37 Yêu cầu đổi trả](#uc-37-yêu-cầu-đổi-trả) · [45 Mua ngay](#uc-45-mua-ngay) |
| Nhân viên kho | [05 Xem và nhập tồn kho](#uc-05-xem-và-nhập-tồn-kho) · [27 Tìm và xác nhận đơn](#uc-27-tìm-và-xác-nhận-đơn) · [28 Giao cho vận chuyển, sửa mã vận đơn](#uc-28-giao-cho-vận-chuyển-sửa-mã-vận-đơn) · [29 Giao thành công](#uc-29-giao-thành-công) · [31 Nhân viên huỷ, giao thất bại](#uc-31-nhân-viên-huỷ-giao-thất-bại) · [38 Xử lý đổi trả](#uc-38-xử-lý-đổi-trả) |
| Bán hàng | [02 Danh mục và môn thể thao](#uc-02-danh-mục-và-môn-thể-thao) · [03 Tạo sản phẩm, phối màu, size](#uc-03-tạo-sản-phẩm-phối-màu-size) · [04 Tải ảnh sản phẩm](#uc-04-tải-ảnh-sản-phẩm) · [06 Tạo mã giảm giá](#uc-06-tạo-mã-giảm-giá) · [36 Ẩn đánh giá](#uc-36-ẩn-đánh-giá) · [43 Đặt lịch mở bán](#uc-43-đặt-lịch-mở-bán) |
| Quản trị | [01 Phân quyền nhân viên](#uc-01-phân-quyền-nhân-viên) · [32 Ghi nhận hoàn tiền](#uc-32-ghi-nhận-hoàn-tiền) · [39 Doanh thu và việc cần làm](#uc-39-doanh-thu-và-việc-cần-làm) · [40 Xuất CSV](#uc-40-xuất-csv) · [41 Đổi vai trò, khoá tài khoản](#uc-41-đổi-vai-trò-khoá-tài-khoản) · [42 Xem nhật ký](#uc-42-xem-nhật-ký) |

Mỗi use case xếp vào người làm chính. Nhân viên cũng mua hàng được như khách.

## Mục lục

| Chương | Nội dung | Use case |
|---|---|---|
| [0](#0-trước-khi-mở-cửa) | Kiến thức nền: hệ thống, các tầng, khái niệm, database | |
| [1](#1-thứ-hai-dựng-cửa-hàng) | Dựng cửa hàng | 01 → 06 |
| [2](#2-thứ-ba-minh-dạo-hàng) | Dạo hàng khi chưa có tài khoản | 07 → 10 |
| [3](#3-minh-lập-tài-khoản) | Tài khoản | 11 → 17 |
| [4](#4-đôi-cuối-cùng) | Giỏ, báo giá, đặt hàng | 18 → 20 |
| [5](#5-trả-tiền) | Thanh toán và email | 21 → 25 |
| [6](#6-giao-hàng-và-những-lúc-không-suôn-sẻ) | Xử lý đơn, huỷ, hoàn tiền | 26 → 32 |
| [7](#7-sau-khi-nhận-hàng) | Yêu thích, đánh giá, trả hàng | 33 → 38 |
| [8](#8-thứ-bảy-lan-nhìn-lại-tuần) | Báo cáo và quản trị | 39 → 42 |
| [9](#9-chủ-nhật-1000-người-100-đôi) | Mở bán giới hạn | 43 → 45 |
| [10](#10-hậu-trường) | Giới hạn, cache, giám sát, sao lưu, deploy | 46 → 50 |
| [11](#11-cẩm-nang-kỹ-thuật) | Cẩm nang kỹ thuật: 20 bài, mỗi bài một kỹ thuật | |
| [12](#12-rút-lại) | Tổng kết và tự kiểm tra | |

## Nhân vật

| Người | Vai trò | Trong chuyện |
|---|---|---|
| **Lan** | `ADMIN` | Chủ cửa hàng |
| **Phúc** | `SALES` | Đăng sản phẩm, tạo mã giảm giá, đặt lịch mở bán |
| **Tuấn** | `WAREHOUSE` | Lo kho, giao đơn, nhận hàng trả |
| **Minh** | khách | Mọi việc gần như suôn sẻ |
| **Hà** | khách | Gặp gần hết các trường hợp xui |

Món hàng được theo dõi suốt chuyện: giày **Stride Runner đen, size 42**, giá 2.000.000₫, trong kho còn **một đôi**.

---

## 0. Trước khi mở cửa

Chương này là phần nền. Học kỹ một lần thì 50 use case phía sau dễ hơn rất nhiều.

### 0.1. Ai nói chuyện với ai

Hệ thống giống một cửa hàng có nhiều người làm, mỗi người một việc.

![Ai nói chuyện với ai](so-do/hinh/01-tong-the.svg)

| Thành phần | Ví như | Nhiệm vụ | Nếu nó chết |
|---|---|---|---|
| Nginx | Người gác cửa | Nhận HTTPS, trả file web, chuyển `/api/` vào API, giữ danh mục 2 giây | Trang tắt |
| API | Nhân viên quầy | Trả lời từng yêu cầu của khách | Trang không dùng được |
| Worker | Nhân viên hậu cần | Gửi email, huỷ đơn quá hạn, đối soát, dọn dẹp | Khách vẫn mua được, việc nền phải chờ |
| PostgreSQL | Sổ cái | Giữ mọi dữ liệu thật | Cửa hàng dừng |
| Redis cache | Tờ giá dán cửa | Bản chép danh mục, mất cũng được | Chậm hơn |
| Redis hàng đợi | Bảng ghim phiếu | Việc gửi email đang chờ, bộ đếm giới hạn | Email nằm chờ trong outbox |

API và worker là **hai tiến trình chạy từ cùng một bộ mã**. Lý do tách: nếu máy chủ thư chậm hay treo, chỉ worker bị chậm, khách đang mua không bị ảnh hưởng.

![Worker làm gì, bao lâu một lần](so-do/hinh/48-viec-nen.svg)

Để ý VNPay: API **không gọi** VNPay. API chỉ ký một đường link để trình duyệt mở, và nhận tin VNPay gửi về. Bên chủ động đi hỏi VNPay là worker. Nhờ vậy VNPay chậm thì khách đang đặt hàng không phải chờ theo.

### 0.2. Một request đi qua những tầng nào

Đây là điều quan trọng nhất để đọc code. Mọi yêu cầu đều đi cùng một con đường:

![Một request đi qua những tầng nào](so-do/hinh/02-tang-code.svg)

| Tầng | Câu hỏi nó trả lời | Làm gì | Không làm |
|---|---|---|---|
| `routes` | URL này ai lo? | Nối URL với các bước kiểm tra và controller | Luật nghiệp vụ |
| `controllers` | Khách gửi gì, trả lời gì? | Đọc request, kiểm hình dạng bằng Zod, gọi service, trả response | Luật nghiệp vụ |
| `services` | Được phép làm không, làm thế nào? | Luật nghiệp vụ, quyết định transaction | Biết về HTTP, gọi thẳng Prisma |
| `repositories` | Lấy và cất dữ liệu ra sao? | Câu truy vấn có tên | Luật nghiệp vụ |
| `models` | Tính toán thế nào? | Hàm thuần: tiền, giá, trạng thái được chuyển | Gọi tầng khác |

Ví dụ với yêu cầu đặt hàng:

```ts
// routes: ai gửi POST /orders thì kiểm đăng nhập trước, rồi giao cho postOrder
orderRouter.post('/orders', authenticate, postOrder)

// controller: đọc dữ liệu, gọi service, trả lời
const input = parseInput(placeOrderSchema, req.body)
const { order, paymentUrl, replayed } = await orderPlacementService.placeOrder({ … })
res.status(replayed ? 200 : 201).json({ ...order, paymentUrl })

// service: suy nghĩ (giá bao nhiêu, còn hàng không, ghi gì)
// repository: chạy SQL
```

**Vì sao chia nhiều tầng thế.** Thử viết gộp: controller vừa đọc request, vừa kiểm tồn, vừa chạy SQL. Tới lúc mở bán cần đặt hàng theo cách khác, bạn phải chép lại đoạn kiểm tồn. Tới lúc viết test cho công thức tính tiền, bạn phải dựng cả máy chủ web lẫn database. Tách ra thì:

| Muốn | Chỉ cần đụng |
|---|---|
| Đổi URL, đổi dạng JSON trả về | `routes`, `controllers` |
| Đổi luật ("mỗi khách tối đa 5 đơn COD chờ") | `services` |
| Viết lại câu SQL cho nhanh | `repositories` |
| Test công thức hoàn tiền | gọi thẳng hàm trong `models`, không cần database |

Luật "tầng nào được gọi tầng nào" do công cụ kiểm trong CI (`pnpm boundaries`), không dựa vào trí nhớ của người viết.

![Module nào dùng module nào](so-do/hinh/03-module.svg)

Code chia theo **module** trong `apps/api/src/modules/`: `account`, `catalog`, `cart`, `order`, `payment`, `review`, `favorite`, `notification`, `dashboard`, `audit`. Muốn hiểu một chức năng, mở module đó và lần theo `http/` → `services/` → `repositories/`. Đường dẫn trong tài liệu này đều tính từ `apps/api/src/`.

### 0.3. Bảy khái niệm sẽ gặp suốt câu chuyện

#### Transaction: được cả, hoặc không gì cả

Chuyển 100.000₫ từ An sang Bình gồm hai việc: trừ An, cộng Bình. Mất điện đúng ở giữa thì sao?

| Không có transaction | Có transaction |
|---|---|
| An bị trừ, Bình không nhận, tiền biến mất | Cả hai việc bị huỷ, như chưa từng làm |

Trong code, `runInTransaction(async (tx) => { … })` mở một transaction. Mọi câu lệnh nhận `tx` là thuộc cùng transaction đó. Chạy tới cuối thì `COMMIT` (ghi thật). Có lỗi ném ra ở bất kỳ đâu thì `ROLLBACK` (huỷ hết).

#### Khoá dòng: đến sau thì đợi

Giống phòng thử đồ: một người vào thì đóng cửa, người sau đợi ngoài. Không ai bị từ chối, chỉ phải đợi.

```sql
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;   -- tôi đang sửa đơn này, ai muốn sửa thì đợi
```

Khoá tự nhả khi transaction kết thúc.

Một chỗ hay nhầm: **có transaction chưa chắc đã an toàn**. Transaction chỉ lo "được cả hoặc không gì". Nó không tự bắt hai người xếp hàng. Muốn xếp hàng phải khoá, hoặc dùng cách kế tiếp.

#### UPDATE có điều kiện: kiểm và sửa trong một câu

```sql
UPDATE skus SET stock = stock - 1 WHERE id = $1 AND stock >= 1;
```

Đọc là: "trừ 1, **nếu** còn ít nhất 1". Database trả về số dòng đã sửa: `1` là thành công, `0` là không đủ. Vì kiểm và sửa nằm chung một câu nên không ai chen vào giữa được.

#### Version: biết người ta đang nhìn dữ liệu cũ

Mỗi dòng có một số `version`, mỗi lần sửa thì tăng 1. Ai muốn lưu phải gửi kèm số mình đã đọc. Lệch số nghĩa là có người sửa trước, server trả `409 VERSION_CONFLICT`.

#### Idempotency: làm hai lần cũng như một lần

"Đặt số lượng bằng 2" làm mấy lần vẫn là 2. "Cộng thêm 1" làm hai lần thì sai. Mạng hay rớt khiến trình duyệt gửi lại, nên chỗ nào quan trọng cũng phải hỏi: **chạy hai lần thì sao?**

#### Outbox: ghi phiếu nhắc, làm sau

Đặt đơn xong phải gửi email. Thay vì gửi ngay, hệ thống ghi một dòng "cần gửi email" **cùng transaction với đơn hàng**. Worker đọc dòng đó và gửi sau. Chi tiết ở [UC-25](#uc-25-gửi-email).

#### AppError: lỗi nghiệp vụ có mã

```ts
throw new AppError('OUT_OF_STOCK', { detail: 'Size 42 chỉ còn 0.' })
```

Mã lỗi (`OUT_OF_STOCK`) để web biết phải làm gì. `detail` để người đọc.

#### Hàm gặp nhiều nhất: `withUserLock`

```ts
export function withUserLock<T>(userId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return runInTransaction(async (tx) => {   // ①
    await lockUser(userId, tx)              // ②
    return work(tx)                         // ③
  })
}
```

- ① Mở một transaction.
- ② Khoá dòng của khách này trong bảng `users`.
- ③ Làm việc được giao, trong cùng transaction.

Tác dụng: hai yêu cầu của **cùng một khách** chạy lần lượt. Khách khác không phải đợi.

### 0.4. Database: các bảng và lưới an toàn

Gần như mọi luật cuối cùng đều nằm ở đây, nên hãy làm quen bảng trước.

#### Sơ đồ bảng chính

![Các bảng chính](so-do/hinh/04-database.svg)

Đủ các quan hệ, kể cả giỏ hàng, hoàn tiền và sổ kho:

```mermaid
erDiagram
    categories ||--o{ products : "chứa"
    products ||--o{ colorways : "có màu"
    colorways ||--o{ skus : "có size"
    colorways ||--o{ product_images : "có ảnh"
    users ||--o{ orders : "đặt"
    users ||--o| carts : "có"
    carts ||--o{ cart_items : "gồm"
    skus ||--o{ cart_items : ""
    orders ||--o{ order_items : "gồm"
    skus ||--o{ order_items : ""
    orders ||--o{ payments : "lần trả"
    orders ||--o{ order_status_history : "lịch sử"
    orders ||--o{ refunds : "hoàn"
    orders ||--o{ order_returns : "trả hàng"
    orders ||--o{ outbox_events : "việc cần làm"
    skus ||--o{ stock_movements : "sổ kho"
```

| Nhóm | Bảng |
|---|---|
| Hàng hoá | `categories`, `sports`, `product_sports`, `products`, `colorways`, `product_images`, `skus`, `drops` |
| Người dùng | `users`, `refresh_tokens`, `password_resets` (link email), `recovery_codes`, `addresses` |
| Mua | `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`, `promo_codes` |
| Tiền | `payments`, `refunds`, `order_returns`, `order_return_items` |
| Sau mua | `favorites`, `reviews`, `stock_alerts` |
| Vận hành | `outbox_events`, `audit_logs`, `stock_movements`, `daily_sales` |

#### Lưới an toàn: ràng buộc trong database

Code có thể có lỗi. Ràng buộc là chốt chặn cuối: dữ liệu sai thì database **từ chối ghi**.

```sql
CHECK (stock >= 0)                                   -- skus: không bao giờ bán âm
CHECK (reserved >= 0)                                -- skus
CHECK (quantity BETWEEN 1 AND 5)                     -- cart_items, order_items
CHECK (sale_price IS NULL OR (sale_price > 0 AND sale_price < price))   -- colorways
CHECK (total = subtotal - discount + shipping_fee)   -- orders: tiền phải cộng đúng
CHECK (line_total = unit_price * quantity)           -- order_items
CHECK (percent BETWEEN 1 AND 90)                     -- promo_codes
CHECK (rating BETWEEN 1 AND 5)                       -- reviews

UNIQUE (user_id, idempotency_key)   -- orders: một lần bấm, một đơn
UNIQUE (drop_id, user_id)           -- orders: mỗi người một đôi ở đợt mở bán
UNIQUE (order_id, sku_id)           -- order_items
UNIQUE (colorway_id, size)          -- skus
UNIQUE (product_id, user_id)        -- reviews

-- Index một phần: "unique" chỉ áp cho những dòng thoả điều kiện
CREATE UNIQUE INDEX payments_one_pending_per_order ON payments (order_id) WHERE status = 'PENDING';
CREATE UNIQUE INDEX addresses_user_id_default_key ON addresses (user_id) WHERE is_default;
```

#### Trigger: việc database tự làm

| Trigger | Làm gì |
|---|---|
| `skus_stock_movement` | Tồn đổi thì tự ghi sổ kho |
| `colorways_search_text`, `products_…`, `categories_…` | Tính lại chuỗi tìm kiếm |
| `order_status_history_delivered_at` | Đơn sang `DELIVERED` thì ghi `orders.delivered_at` |
| `…_no_update_delete` | Cấm sửa, xoá lịch sử đơn và nhật ký |

#### Cách đọc các khối SQL trong tài liệu

Mỗi use case có một khối **Database**. Có hai loại câu:

- **`[tay]`**: câu SQL viết thẳng trong code, chép gần nguyên văn.
- **`[Prisma]`**: code gọi Prisma (ví dụ `db.order.create`), SQL ở đây là câu **tương đương** viết gọn. Câu Prisma sinh thật dài hơn (liệt kê mọi cột) nhưng cùng ý.

`$1`, `$2` là tham số. Giá trị của người dùng luôn đi bằng tham số, không nối vào chuỗi SQL, nên không bị SQL injection.

Muốn xem câu thật khi chạy ở máy: bật log câu lệnh của PostgreSQL, hoặc dùng `EXPLAIN ANALYZE` với câu trong tài liệu.

`FOR NO KEY UPDATE` gặp rất nhiều: **khoá dòng để sửa**, ai muốn sửa cùng dòng phải đợi, nhưng bảng khác vẫn thêm được dòng trỏ tới nó.

### 0.5. Theo chân một request thật

Mục 0.2 nói về các tầng. Trước khi tới được `routes`, request còn đi qua một dãy **middleware**.

**Middleware là gì?** Là một hàm đứng giữa đường. Nó nhận request, làm một việc nhỏ, rồi chọn một trong hai:

- gọi `next()`: cho đi tiếp;
- ném lỗi hoặc trả lời luôn: dừng tại đây, các bước sau không chạy.

Giống vào toà nhà: quẹt thẻ, qua máy soi, rồi mới tới thang máy. Trượt ở cửa nào thì dừng ở cửa đó.

**Dãy cửa của Stride**, rút gọn từ `app.ts`:

```ts
app.use(requestId)                                                   // ①
app.use(httpMetrics)                                                 // ②
app.use(pinoHttp({ … }))                                             // ③
app.use(helmet())                                                    // ④
app.use(express.json({ limit: '100kb' }))                            // ⑤
app.use(healthRouter)                                                // ⑥
app.use('/api/v1', (_req, res, next) => { … })                       // mặc định không ai được lưu câu trả lời
app.use('/api/v1', paymentRouter)                                    // ⑦
app.use(
  '/api/v1',
  ipRateLimit({ max: config.RATE_LIMIT_PER_MINUTE, windowMs: 60_000 }),   // ⑧
  apiRouter,                                                         // ⑨
)
app.use(notFoundHandler)                                             // ⑩
app.use(errorHandler)                                                // ⑪
```

| | Cửa | Làm gì |
|---|---|---|
| ① | `requestId` | Gắn cho request một mã. Mã này có trong log và trong câu trả lời lỗi, nên khách đọc mã là tìm ra dòng log |
| ② | `httpMetrics` | Đo thời gian, đếm theo mã trạng thái |
| ③ | `pinoHttp` | Ghi log. Không ghi header, IP hay phần sau dấu `?`, vì ở đó có token và email |
| ④ | `helmet` | Thêm các header bảo mật |
| ⑤ | `express.json` | Biến chuỗi JSON thành object `req.body`. Quá 100 KB thì từ chối |
| ⑥ | `healthRouter` | `/healthz`, `/readyz` cho máy giám sát |
| ⑦ | `paymentRouter` | IPN của VNPay. Đứng **trước** cửa ⑧ vì VNPay gọi dồn từ vài IP, và đã có chữ ký để kiểm |
| ⑧ | `ipRateLimit` | Một IP gọi quá 300 lần một phút thì trả `429` |
| ⑨ | `apiRouter` | Toàn bộ nghiệp vụ |
| ⑩ | `notFoundHandler` | Không ai nhận URL này thì `404` |
| ⑪ | `errorHandler` | Nơi **mọi** lỗi rơi xuống |

**Thứ tự là luật, không phải thói quen.** Đổi ① xuống dưới ③ thì log không có mã. Đưa ⑦ xuống sau ⑧ thì lúc đông đơn, tin báo tiền của VNPay bị chặn. `errorHandler` phải nằm cuối, vì Express chuyển lỗi xuống phía dưới.

Dòng không đánh số gắn `Cache-Control: private, no-store` cho mọi câu trả lời. Chỉ route danh mục mở ra cho lưu ([UC-47](#uc-47-cache-danh-mục)). Mặc định đóng thì quên một chỗ chỉ làm chậm; mặc định mở thì quên một chỗ là lộ giỏ hàng của người khác.

**Theo chân `POST /api/v1/orders`:**

```mermaid
sequenceDiagram
    participant W as Web
    participant M as Middleware
    participant C as Controller
    participant S as Service
    participant D as PostgreSQL
    W->>M: POST /orders + Bearer token + Idempotency-Key
    M->>M: mã request, log, JSON, giới hạn IP
    M->>M: authenticate: token còn hạn, đúng chữ ký?
    M->>C: req.auth = { userId, role }
    C->>C: Zod kiểm hình dạng body
    C->>S: placeOrder({ userId, input, … })
    S->>D: BEGIN … trừ kho, ghi đơn … COMMIT
    S-->>C: đơn hàng
    C-->>W: 201 + JSON
```

**Còn khi có lỗi?** Service chỉ cần `throw new AppError('OUT_OF_STOCK', …)`. Không ai phải `try/catch` ở giữa: lỗi bay thẳng tới `errorHandler`, và ở đó thành một câu trả lời theo chuẩn RFC 9457:

```json
{
  "type": "https://stride.local/errors/out-of-stock",
  "title": "…",
  "status": 409,
  "code": "OUT_OF_STOCK",
  "detail": "Size 42 của Stride Runner (Đen) chỉ còn 0.",
  "requestId": "…",
  "errors": [{ "skuId": "…", "requested": 1, "available": 0 }]
}
```

`errorHandler` chia lỗi thành ba loại:

| Loại | Ví dụ | Trả |
|---|---|---|
| Lỗi nghiệp vụ, hoặc request sai định dạng | Hết hàng, sai mật khẩu, JSON hỏng | Mã 4xx, kèm `code` và câu giải thích |
| Database bận hoặc mất kết nối | Hết hạn chờ khoá, deadlock | `503` kèm `Retry-After: 5`: khách thử lại là được |
| Không lường trước | Lỗi lập trình | `500`. Log ghi đủ, nhưng **không** đưa câu SQL hay dấu vết lỗi cho khách |

### 0.6. Kết nối database: thứ quý nhất

Mỗi lần nói chuyện với PostgreSQL cần một **kết nối**. Mở kết nối mới thì chậm, nên API mở sẵn một nhóm và dùng lại. Nhóm đó gọi là **pool**.

Hình dung quán có 10 bàn (`DATABASE_POOL_SIZE`, mặc định 10). Khách tới, có bàn trống thì ngồi, hết bàn thì đứng chờ. **Một transaction ngồi một bàn từ `BEGIN` tới `COMMIT`.** Transaction chạy lâu là giữ bàn lâu, và người chỉ muốn xem giày cũng phải đứng chờ.

```ts
max: config.DATABASE_POOL_SIZE,
connectionTimeoutMillis: 10_000,                // ①
lock_timeout: 10_000,                           // ②
statement_timeout: 15_000,                      // ③
idle_in_transaction_session_timeout: 30_000,    // ④
```

- ① Chờ bàn trống tối đa 10 giây.
- ② Chờ người khác nhả khoá tối đa 10 giây.
- ③ Một câu SQL chạy tối đa 15 giây.
- ④ Mở transaction rồi bỏ đó 30 giây thì database cắt.

**Vì sao chỗ nào cũng có hạn?** Không có hạn thì một câu bị treo giữ bàn mãi mãi. Mười câu như vậy là cả quán đóng cửa, dù máy vẫn chạy.

Ba thói quen rút ra, và bạn sẽ thấy chúng lặp lại trong code:

1. Việc nặng làm **trước** khi mở transaction (băm mật khẩu ở [UC-12](#uc-12-đăng-nhập)).
2. Không gọi ra ngoài trong lúc giữ transaction (hỏi VNPay ở [UC-24](#uc-24-đối-soát-khi-ipn-không-tới)).
3. Chỗ nào đông thì cho xếp hàng **ngoài** cửa (mở bán ở [UC-45](#uc-45-mua-ngay)).

### 0.7. Redis làm bốn việc

Redis là kho dữ liệu nằm trong bộ nhớ, rất nhanh. Nhiều người nghĩ nó chỉ để cache. Ở Stride nó làm bốn việc:

| Việc | Dữ liệu trong Redis | Redis hỏng thì |
|---|---|---|
| Cache danh mục ([UC-47](#uc-47-cache-danh-mục)) | Chuỗi JSON, sống 30 giây | Đọc thẳng database, chậm hơn |
| Đếm số lần gọi ([UC-46](#uc-46-giới-hạn-số-lần-gọi)) | Số đếm theo từng IP, từng email | Mỗi tiến trình tự đếm trong bộ nhớ |
| Giới hạn số việc chạy cùng lúc ([UC-45](#uc-45-mua-ngay)) | Danh sách ai đang giữ chỗ | Mỗi tiến trình tự giữ phần của mình |
| Hàng đợi email ([UC-25](#uc-25-gửi-email)) | Các việc đang chờ gửi | Phiếu nằm lại trong `outbox_events`, gửi sau |

**Vì sao chạy hai Redis riêng.** Khi hết bộ nhớ, hai loại dữ liệu cần hai cách cư xử ngược nhau:

| | `redis` (hàng đợi, bộ đếm) | `cache` (danh mục) |
|---|---|---|
| Khi đầy | Từ chối ghi thêm (`noeviction`) | Bỏ bớt bản ít dùng (`allkeys-lru`) |
| Ghi xuống đĩa | Có (`appendonly yes`) | Không |
| Vì | Mất một việc là mất một email | Mất thì đọc lại từ database |

Gộp chung thì lúc cache đầy, Redis có thể xoá nhầm việc gửi email.

**Luật chung:** PostgreSQL giữ sự thật. Redis chết thì cửa hàng chậm đi, không sai đi.

### 0.8. Phía trình duyệt

Backend không đứng một mình. Biết web giữ cái gì ở đâu thì nhiều luồng dễ hiểu hơn hẳn.

![Phía trình duyệt: dữ liệu nằm ở đâu](so-do/hinh/05-phia-web.svg)

| Dữ liệu | Nằm ở đâu | Vì sao ở đó |
|---|---|---|
| Access token | Một biến JavaScript trong `lib/api-client.ts` | Script lạ không đọc trộm lâu dài được. Tải lại trang thì mất, và được xin lại |
| Refresh token | Cookie `httpOnly` | JavaScript không đọc được, trình duyệt tự gửi |
| Giỏ của khách chưa đăng nhập | `localStorage`, khoá `stride.guest-cart.v1` | Đóng trình duyệt mở lại vẫn còn |
| Bộ lọc, trang đang xem, cách giao | Trên URL | Gửi link, bấm Back, tải lại đều đúng |
| Sản phẩm, đơn hàng, giỏ sau đăng nhập | Bộ nhớ của TanStack Query | Bản sao tạm của dữ liệu server |

**Token hết hạn thì sao?** Mọi lời gọi API đi qua một hàm. Gặp `401`, nó tự xin token mới rồi gửi lại đúng một lần:

```ts
let response = await send(path, options)
if (response.status === 401 && !path.startsWith('/auth/')) {       // ①
  const user = await refreshSession()                              // ②
  …
  if (user !== null) response = await send(path, options)          // ③
}
```

- ① Riêng `/auth/*` thì không: `401` ở đó nghĩa là sai mật khẩu thật.
- ② Xin token mới bằng cookie.
- ③ Gửi lại yêu cầu ban đầu. Khách không thấy gì.

**Một trang mở ra gọi 5 API cùng lúc, cả 5 cùng gặp `401` thì sao?** Chỉ một lần xin token, bốn lời gọi kia chờ chung kết quả:

```ts
refreshing ??= withRefreshLock(postRefresh).finally(() => {
  refreshing = null
})
return refreshing
```

`??=` nghĩa là "chưa có thì mới tạo". Người đầu tiên tạo lời hứa (Promise), người sau nhận lại đúng lời hứa đó. Còn hai **tab** khác nhau thì không chung biến, nên `withRefreshLock` dùng khoá của trình duyệt (Web Locks) để hai tab xếp hàng.

**Khi nào web tự gọi lại?** Lỗi mạng và 5xx: đọc lại thêm một lần. Lỗi 4xx: không, vì đó là câu trả lời thật, hỏi lại cũng vậy.

### 0.9. Một đơn hàng đi hết hệ thống

Trước khi vào từng use case, hãy nhìn cả chặng đường một lần. Đây là đơn trả online của Minh, từ lúc bấm nút tới lúc nhận giày:

![Một đơn hàng đi hết hệ thống](so-do/hinh/24-don-hang.svg)

| Bước | Trạng thái đơn | Tiền | Mở file nào | Đọc kỹ ở |
|---|---|---|---|---|
| 1 → 3 | `PENDING` | `UNPAID` | `order-placement.service.ts` | [UC-20](#uc-20-đặt-hàng) |
| 4, 8 | không đổi | không đổi | `outbox.service.ts` | [UC-25](#uc-25-gửi-email) |
| 5 → 7 | vẫn `PENDING` | `PAID` | `payment.service.ts` | [UC-21](#uc-21-thanh-toán-qua-vnpay) |
| Sau đó | `CONFIRMED` → `SHIPPING` → `DELIVERED` | `PAID` | `order-transition.service.ts` | [Chương 6](#6-giao-hàng-và-những-lúc-không-suôn-sẻ) |

**Trạng thái đơn và trạng thái tiền là hai cột riêng.** Trả tiền xong đơn vẫn `PENDING`, vì "đã trả" và "cửa hàng đã xác nhận" là hai việc do hai bên làm.

Ba nhánh rẽ khỏi đường thẳng này:

| Chuyện gì | Ai xử lý | Đọc ở |
|---|---|---|
| Khách không trả trong 15 phút | Worker tự huỷ, trả hàng về kho | [UC-23](#uc-23-tự-huỷ-đơn-quá-hạn) |
| Khách trả rồi mà IPN không tới | Worker đi hỏi VNPay | [UC-24](#uc-24-đối-soát-khi-ipn-không-tới) |
| Khách huỷ đơn đã trả | Lan hoàn tiền rồi ghi nhận | [UC-32](#uc-32-ghi-nhận-hoàn-tiền) |

---

## 1. Thứ Hai: dựng cửa hàng

Cửa hàng chưa có gì để bán. Lan phân việc, Phúc đăng hàng, Tuấn nhập kho.

### UC-01. Phân quyền nhân viên

| Bản đồ | |
|---|---|
| **Gọi** | `PATCH /admin/users/{id}` |
| **Code API** | Module `account`: `http/user-admin.controller.ts` → `services/user-admin.service.ts` → `repositories/user-admin.repository.ts` |
| **Code web** | `features/admin/components/user-sheet.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Phúc và Tuấn tự đăng ký tài khoản như khách thường. Lan đổi vai trò của Phúc thành `SALES`, của Tuấn thành `WAREHOUSE`.

**Luồng**

![Ba lớp kiểm quyền](so-do/hinh/06-phan-quyen.svg)

1. Lan mở trang quản trị, chọn tài khoản, đổi vai trò.
2. Web gửi `PATCH /admin/users/{id}`.
3. Server kiểm ba lớp: Lan đã đăng nhập? Lan là nhân viên? Vai trò của Lan có quyền này?
4. Service khoá dòng người bị sửa và kiểm các luật.
5. Ghi nhật ký, đổi vai trò, cùng trong một transaction.

**Đọc code.** Lớp kiểm quyền:

```ts
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!can(authOf(req).role, permission)) throw forbidden()   // ①
    next()                                                      // ②
  }
}
```

- ① Hỏi bảng quyền: vai trò này có được làm việc này không? Không thì dừng với lỗi `403`.
- ② Được thì đi tiếp sang controller.

Bảng quyền nằm ở một file duy nhất, `shared/models/role.ts`:

| Quyền | Kho | Bán hàng | Quản trị |
|---|:-:|:-:|:-:|
| Xử lý đơn, trả hàng, sửa tồn | ✓ | | ✓ |
| Xem tồn | ✓ | ✓ | ✓ |
| Sản phẩm, mã giảm giá, đánh giá | | ✓ | ✓ |
| Hoàn tiền, báo cáo, nhật ký, người dùng | | | ✓ |

Luật khi đổi vai trò, `modules/account/services/user-admin.service.ts`:

```ts
const losesAdmin = (role !== undefined && role !== 'ADMIN') || isLocked === true        // ①
if (current.role === 'ADMIN' && !wasLocked && losesAdmin) await assertAnotherAdmin(id, tx)  // ②
if (role !== undefined && role !== current.role) {
  if (role !== 'CUSTOMER' && current.emailVerifiedAt === null) {                          // ③
    throw new AppError('FORBIDDEN', { detail: 'Tài khoản này chưa xác minh email.' })
  }
  …
```

- ① Thao tác này có làm mất đi một quản trị không (hạ vai trò, hoặc khoá)?
- ② Nếu có, phải còn ít nhất một quản trị khác.
- ③ Chỉ trao vai trò nhân viên cho email đã xác minh. Gõ nhầm một chữ trong email là trao quyền cho người lạ.

**Vì sao phải có một khoá riêng cho quản trị.** Cửa hàng có đúng hai quản trị, Lan và An. Cùng một giây, Lan hạ quyền An, còn An hạ quyền Lan. Nếu mỗi bên chỉ khoá dòng người bị sửa:

```mermaid
sequenceDiagram
    participant L as Lan hạ An
    participant A as An hạ Lan
    participant DB as users
    L->>DB: khoá dòng An
    A->>DB: khoá dòng Lan
    Note over L,A: hai dòng khác nhau, không ai phải đợi
    L->>DB: còn quản trị nào ngoài An? Có: Lan
    A->>DB: còn quản trị nào ngoài Lan? Có: An
    L->>DB: An thành khách
    A->>DB: Lan thành khách
    Note over DB: không còn quản trị nào
```

Mỗi bên đều kiểm đúng mà kết quả vẫn sai, vì luật nói về **cả nhóm quản trị** còn khoá chỉ giữ **một dòng**. Cách sửa: hai thao tác phải xin **cùng một khoá** (`lockAdminChanges`). Người thứ hai đợi, tới lúc đếm thì không còn ai khác và bị từ chối.

**Đọc code: cái khoá chung**

```ts
async function assertAnotherAdmin(id: string, tx: Db): Promise<void> {
  await lockAdminChanges(tx)                                    // ①
  if ((await countOtherActiveAdmins(id, tx)) > 0) return        // ②
  throw new AppError('FORBIDDEN', { detail: 'Phải còn ít nhất một quản trị đang mở.' })
}

// repository
await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-accounts'))`
```

- ① Xin khoá. Khoá này không gắn với dòng nào trong bảng. Nó gắn với một **con số**, và `hashtext('admin-accounts')` đổi cái tên thành con số đó. Ai xin cùng tên thì xếp hàng.
- ② Có khoá rồi mới đếm. **Đúng thứ tự này** mới an toàn: đếm trước rồi khoá thì con số đã cũ.

`xact` là viết tắt của transaction: khoá tự nhả khi transaction kết thúc, không phải nhớ mở ra.

**Hai luật nữa**

- Không ai được tự đổi vai trò hay khoá chính mình, để không lỡ tay tự nhốt mình ngoài cửa.
- Mỗi request `/admin` đọc lại vai trò từ database, không tin vai trò ghi trong token. Hạ quyền có hiệu lực ngay.

**Xác thực hai lớp.** Lan bật thêm mã 6 số từ ứng dụng xác thực (`modules/account/services/two-factor.service.ts`). Đăng nhập cần mật khẩu **và** mã này.

Ở trang thật, hai lớp là **bắt buộc** với nhân viên. Cả nhánh `/admin` đi qua một hàng cửa, khai đúng một dòng ở `routes.ts`:

```ts
apiRouter.use('/admin', authenticate, requireStaff, requireStaffTwoFactor)
//                      ① đăng nhập?  ② nhân viên?  ③ đã bật hai lớp?
```

- ③ Chưa bật thì trả `403 TWO_FACTOR_SETUP_REQUIRED`. Trang quản trị đưa Lan tới phần cài đặt ở trang tài khoản, bật xong là vào được.
- Cửa ③ tách khỏi ② vì Lan phải gọi được `/me/two-factor` để bật. Gộp làm một thì người chưa bật không có đường nào để bật.
- Nhân viên không tự tắt được. Đổi điện thoại thì người vận hành đặt lại trên máy chủ.
- Máy dev tắt luật này bằng biến `STAFF_TWO_FACTOR_REQUIRED`. Bật mà quên khoá mã hoá thì API không khởi động, thay vì chạy mà không ai vào được.

**Một mã chỉ dùng một lần**

```ts
where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },   // ①
data: { totpLastStep: step },                                                          // ②
```

- `step` là số thứ tự của khoảng 30 giây hiện tại.
- ① Chỉ nhận mã của khoảng **mới hơn** lần đã dùng, nên một mã không dùng được hai lần.
- ② Nhớ lại khoảng vừa dùng.

Khoá bí mật được **mã hoá** (không băm, vì server cần đọc lại để tính mã), chìa mã hoá nằm trong `.env`. Kèm 8 mã dự phòng cho lúc mất điện thoại.

**Bẫy: hai tab cùng cài.** Tab A vừa xác nhận xong, tab B mới bấm "bắt đầu cài" và ghi một khoá mới đè lên. Điện thoại đang giữ khoá cũ nên mọi mã đều sai: Lan bị nhốt ngoài. Vì vậy câu hỏi "đã bật chưa" được hỏi lại **bên trong** khoá:

```ts
await withUserLock(userId, async (tx) => {
  const { totpEnabledAt } = await twoFactorOf(userId, tx)                     // ① đọc lại dưới khoá
  if (totpEnabledAt !== null) throw new AppError('INVALID_TRANSITION', { … }) // ② đã bật thì thôi
  await updateTotp(userId, { totpSecret: sealSecret(secret) }, tx)
})
```

**Database**

`PATCH /admin/users/{id}` · bảng `users`, `audit_logs`, `refresh_tokens` · lỗi `FORBIDDEN`, `NOT_FOUND`; nhân viên chưa bật hai lớp thì `TWO_FACTOR_SETUP_REQUIRED` ở mọi route `/admin`

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;                  -- [tay] khoá người bị sửa
SELECT pg_advisory_xact_lock(hashtext('admin-accounts'));              -- [tay] chỉ khi mất một quản trị
SELECT count(*) FROM users
  WHERE role = 'ADMIN' AND locked_at IS NULL AND id <> $1;             -- [Prisma] 0 thì từ chối
INSERT INTO audit_logs (actor_id, action, target_id, target_label, before, after)
  VALUES ($2, 'user.role', $1, $3, $4, $5);                            -- [Prisma]
UPDATE users SET role = $6, locked_at = $7 WHERE id = $1;              -- [Prisma]
COMMIT;
```

### UC-02. Danh mục và môn thể thao

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/categories`, `PATCH /admin/categories/{id}`, tương tự với `/admin/sports` |
| **Code API** | Module `catalog`: `http/taxonomy-admin.controller.ts` → `services/taxonomy-admin.service.ts` → `repositories/taxonomy-admin.repository.ts` |
| **Code web** | `features/admin/components/taxonomy-sheet.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) |

**Tình huống.** Phúc tạo danh mục "Giày" có con là "Giày chạy", và môn "Chạy bộ".

![Danh mục: tối đa hai cấp](so-do/hinh/07-danh-muc.svg)

**Luồng**

1. Web gửi `POST /admin/categories`.
2. Server khoá toàn bộ cây danh mục.
3. Kiểm cây vẫn chỉ có hai cấp.
4. Thêm dòng mới, ghi nhật ký.

**Đọc code**

```ts
runInTransaction(async (tx) => {
  await lockCategories(tx)                                        // ①
  assertParent(await findAdminCategories(tx), input.parentId)     // ②
  const row = await insertCategory(data, tx)                      // ③
  …
  await recordAudit({ ...log, action: 'category.create' }, tx)    // ④
```

- ① Khoá **mọi** dòng danh mục.
- ② Danh mục cha không được là con của mục khác.
- ③ Thêm mục mới.
- ④ Ghi ai làm gì, cùng transaction.

**Vì sao khoá cả bảng.** Luật "chỉ hai cấp" nói về quan hệ giữa **nhiều dòng**. Hai người cùng sửa, mỗi người chỉ khoá dòng mình đụng tới, vẫn có thể ghép thành ba cấp. Bảng này nhỏ và ít khi sửa, khoá cả bảng không làm ai chậm.

**Hai quy ước**

- Không xoá danh mục, chỉ **ẩn**: biến khỏi menu và bộ lọc, sản phẩm bên trong vẫn bán.
- Slug (phần chữ trên URL) sinh một lần lúc tạo và không đổi, để link đã gửi cho người khác không bị chết.

**Database**

`POST /admin/categories`, `PATCH /admin/categories/{id}`, tương tự với `/admin/sports` · bảng `categories`, `sports`, `audit_logs` · lỗi `SLUG_TAKEN`

```sql
BEGIN;
SELECT id FROM categories FOR NO KEY UPDATE;                           -- [tay] khoá CẢ cây
SELECT id, parent_id, name FROM categories;                            -- [Prisma] để kiểm hai cấp
INSERT INTO categories (parent_id, name, slug, position, is_active)
  VALUES ($1, $2, $3, $4, true);                                       -- [Prisma] slug trùng → UNIQUE chặn
INSERT INTO audit_logs (…, action) VALUES (…, 'category.create');
COMMIT;
```

### UC-03. Tạo sản phẩm, phối màu, size

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/products`, `…/{id}/colorways`, `/admin/colorways/{id}/skus` |
| **Code API** | Module `catalog`: `http/product-admin.controller.ts` → `services/product-admin.service.ts`, `services/colorway-admin.service.ts` → `repositories/product-admin.repository.ts` |
| **Code web** | `features/admin/components/product-form.tsx`, `features/admin/components/colorway-form.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) |

**Tình huống.** Phúc đăng "Stride Runner", thêm màu Đen giá 2.000.000₫, rồi thêm các size.

![Tạo sản phẩm, phối màu, size](so-do/hinh/08-tao-san-pham.svg)

**Trước hết, hiểu ba tầng hàng hoá**

```
Product      "Stride Runner"     tên, mô tả, danh mục, giới tính
└─ Colorway  "Đen", mã SR-001    giá, giá sale, ảnh
   └─ SKU     size 42            số tồn
```

Giá đặt ở phối màu vì hai màu có thể giảm giá khác nhau. Tồn đặt ở SKU vì khách mua một size cụ thể. Tiền luôn là **số nguyên VND**, để không có sai số làm tròn.

**Luồng**

1. Tạo sản phẩm, lúc này còn **ẩn**.
2. Thêm phối màu, kèm ảnh.
3. Thêm size, tồn bằng 0.
4. Bật hiển thị.

**Đọc code**

```ts
if (product.isActive) throw fieldError('isActive', 'Thêm phối màu rồi mới hiển thị được.')
```

Sản phẩm mới không được bật ngay. Muốn bật, phải có ít nhất một phối màu đang bật, **có ảnh và có size** (`assertSellable`), nên khách không bao giờ mở ra một trang trống. Luật này giữ cả **về sau**: đang bán thì không xoá hết ảnh được (`losesImagesOnSale`).

Khi sửa sản phẩm:

```ts
if (!(await lockProductById(id, tx))) throw notFound('sản phẩm')   // ①
const current = await getAdminProduct(id, tx)                      // ②
assertVersion(current.version, version)                            // ③
```

- ① Khoá sản phẩm trong lúc sửa.
- ② Đọc bản hiện tại.
- ③ So `version` mà form đang giữ với bản hiện tại.

Ví dụ: Phúc mở form lúc 9:00, người khác lưu lúc 9:05, Phúc bấm lưu lúc 9:10. Phúc nhận `409 VERSION_CONFLICT` thay vì đè mất thay đổi của người kia.

**Khi trục trặc**

| Chuyện gì | Hệ thống làm gì |
|---|---|
| Trùng slug | Thêm đuôi ngẫu nhiên rồi thử lại |
| Trùng mã style | Database chặn, trả `STYLE_CODE_TAKEN` |
| Trùng size trong một phối màu | Database chặn, trả `SIZE_TAKEN` |
| Xoá hết ảnh của phối màu khách đang thấy | Từ chối, báo ở ô ảnh: muốn xoá thì ẩn phối màu trước |

**Vì sao không tra trước rồi mới ghi.** Giữa lúc "tra thấy chưa có" và lúc "ghi", người khác vẫn chen vào được. Để ràng buộc `UNIQUE` của database chặn thì không có khe nào.

Size mới có tồn bằng 0. Tồn chỉ đổi qua màn tồn kho, để mọi thay đổi đều có dấu vết.

**Database**

`POST /admin/products`, `…/{id}/colorways`, `/admin/colorways/{id}/skus` · lỗi `SLUG_TAKEN`, `STYLE_CODE_TAKEN`, `SIZE_TAKEN`, `VERSION_CONFLICT`

```sql
INSERT INTO products (category_id, name, slug, gender, is_active) VALUES (…, false);   -- [Prisma]

BEGIN;                                                                 -- thêm màu
SELECT id FROM products WHERE id = $1 FOR NO KEY UPDATE;               -- [tay]
INSERT INTO colorways (product_id, style_code, name, colors, price, sale_price, position) VALUES (…);
-- trigger tự tính colorways.search_text
COMMIT;

INSERT INTO skus (colorway_id, size, size_order, stock) VALUES ($1, $2, $3, 0);        -- tồn luôn 0
```

### UC-04. Tải ảnh sản phẩm

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/uploads` |
| **Code API** | Module `catalog`: `http/upload.controller.ts` → `services/upload.service.ts` → `infra/image-storage.ts` |
| **Code web** | `features/admin/components/image-upload.tsx` |
| **Kỹ thuật** | [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Phúc chọn một tấm ảnh từ máy để gắn vào phối màu Đen.

**Luồng.** Ảnh **không đi qua API**. Trình duyệt gửi thẳng lên kho ảnh R2, API chỉ cấp "giấy phép".

![Tải ảnh sản phẩm](so-do/hinh/09-tai-anh.svg)

**Đọc code**

```ts
const key = `products/${randomUUID()}.${EXTENSIONS[contentType]}`             // ①
const uploadUrl = await presignUpload(IMAGE_STORAGE, { key, contentType, size })  // ②
```

- ① Tên file do server đặt, ngẫu nhiên, nên không ghi đè được ảnh khác.
- ② Tạo link tải có chữ ký. Chữ ký chỉ cho đúng loại file và đúng dung lượng đã khai.

Hàm ký link, `modules/catalog/infra/image-storage.ts`:

```ts
url.searchParams.set('X-Amz-Expires', String(EXPIRES_SECONDS))                      // ①
const signed = await client.sign(url, {
  method: 'PUT',
  headers: { 'Content-Type': contentType, 'Content-Length': String(size) },         // ②
  aws: { signQuery: true, allHeaders: true },                                       // ③
})
```

- ① Link chỉ sống 5 phút.
- ② Loại file và dung lượng là một phần của thứ được ký.
- ③ Chữ ký nằm ngay trên URL, nên trình duyệt chỉ cần `PUT` tới đó, không cần biết khoá R2.

Khai 200 KB mà gửi 20 MB thì header không khớp chữ ký, R2 từ chối. API không cần thấy file vẫn kiểm soát được.

**Vì sao.** Máy chủ nhỏ không phải giữ file trong bộ nhớ hay đĩa. Chưa cấu hình R2 thì nút tải bị ẩn, nhân viên vẫn dán URL được.

**Database**

`POST /admin/uploads` · **không chạm database**: API chỉ ký URL bằng khoá R2. Link ảnh được lưu khi Phúc lưu phối màu:

```sql
INSERT INTO product_images (colorway_id, url, alt, position) VALUES ($1, $2, $3, $4);  -- [Prisma]
```

### UC-05. Xem và nhập tồn kho

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/skus`, `PUT /admin/skus/{id}/stock` |
| **Code API** | Module `catalog`: `http/inventory.controller.ts` → `services/inventory.service.ts` → `repositories/sku.repository.ts` |
| **Code web** | `features/admin/components/stock-editor.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) |

**Tình huống.** Tuấn nhập kho size 42 màu Đen: 1 đôi.

![Nhập tồn khi có người vừa mua](so-do/hinh/10-nhap-ton.svg)

**Ba con số trên màn tồn kho**

| Tên | Cột | Nghĩa |
|---|---|---|
| Bán được | `stock` | Khách còn mua được |
| Chờ giao | `reserved` | Đã có người đặt, chưa xuất kho |
| Trên kệ | `stock + reserved` | Đếm được bằng tay |

Tách làm hai cột vì "trong kho phải có mấy đôi?" và "còn bán được mấy đôi?" là hai câu hỏi khác nhau.

**Luồng**

1. Tuấn mở màn tồn kho. Mỗi dòng kèm một `version`.
2. Tuấn gõ số mới, bấm lưu. Web gửi số mới **và** version đã thấy.
3. Server khoá dòng size đó, so version.
4. Khớp thì ghi, tăng version. Lệch thì báo lỗi kèm số tồn hiện tại.
5. Database tự ghi một dòng vào sổ kho.

**Đọc code**

```ts
const current = await lockSkuStockById(skuId, tx)          // ①
…
if (current.version !== input.version) {                   // ②
  throw new AppError('VERSION_CONFLICT', {
    detail: `Tồn kho vừa thay đổi, hiện còn ${current.stock}. Hãy kiểm tra rồi nhập lại.`,
    …
  })
}
await markStockChanges({ reason: 'STAFF_SET', actorId }, tx)  // ③
const written = await updateStock(skuId, input.stock, tx)     // ④
```

- ① Khoá dòng size và đọc số hiện tại.
- ② Số Tuấn thấy còn đúng không?
- ③ Ghi chú cho sổ kho: ai sửa, vì sao.
- ④ Ghi số mới.

**Vì sao cần version.** Kho đang có 3 đôi, Tuấn đếm thêm 2 đôi mới về và định ghi 5.

| Giờ | Tuấn | Minh | Số trong database |
|---|---|---|---|
| 9:00 | Mở màn tồn kho, thấy 3 | | 3 |
| 9:01 | Đang gõ "5" | Mua 1 đôi | 2 |
| 9:02 | Bấm lưu "5" | | **5** (sai, đúng phải là 4) |

Đôi Minh vừa mua "sống lại" trong sổ, và sẽ bị bán cho người thứ hai. Có version thì lúc 9:02 Tuấn bị từ chối, thấy còn 2, và nhập lại là 4.

**Sao không khoá luôn từ lúc Tuấn mở màn hình?** Tuấn có thể mở rồi đi ăn trưa, cả buổi không ai mua được đôi đó. Khoá chỉ nên giữ vài mili giây. Việc kéo dài theo tốc độ con người thì dùng version.

**Sổ kho.** Code không tự ghi sổ. Một **trigger** (đoạn lệnh database tự chạy khi dữ liệu đổi) chép mọi thay đổi tồn vào `stock_movements`. Nhờ vậy không chỗ nào quên ghi được, và cộng các thay đổi lại luôn bằng tồn hiện tại.

**Database**

`GET /admin/skus`, `PUT /admin/skus/{id}/stock` · bảng `skus`, `stock_movements`, `audit_logs` · lỗi `VERSION_CONFLICT`

```sql
BEGIN;
SELECT id, size, stock, version, is_active FROM skus
  WHERE id = $1 FOR NO KEY UPDATE;                                     -- [tay]
SELECT set_config('stride.stock_change', '{"reason":"STAFF_SET",…}', true);  -- [tay] ghi chú cho trigger
UPDATE skus SET stock = $2, version = version + 1 WHERE id = $1;       -- [Prisma]
INSERT INTO audit_logs (…, action, before, after) VALUES (…, 'sku.stock', …);
COMMIT;  -- lúc này trigger ghi vào stock_movements
```

Trigger làm việc sổ kho:

```sql
CREATE CONSTRAINT TRIGGER skus_stock_movement
  AFTER INSERT OR UPDATE OF stock ON skus
  DEFERRABLE INITIALLY DEFERRED                 -- chạy lúc COMMIT, khi đã biết mã đơn
  FOR EACH ROW EXECUTE FUNCTION record_stock_movement();
-- hàm này: nếu stock đổi thì
--   INSERT INTO stock_movements (sku_id, delta, stock_after, reason, order_id, actor_id) …
```

### UC-06. Tạo mã giảm giá

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/promo-codes`, `PATCH …/{id}` |
| **Code API** | Module `order`: `http/promo-code-admin.controller.ts` → `services/promo-code-admin.service.ts` → `repositories/promo-code.repository.ts` |
| **Code web** | `features/admin/components/promo-code-form.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) |

**Tình huống.** Phúc tạo mã `CHAY10`: giảm 10%, tổng 100 lượt, mỗi khách một lần, hết hạn cuối tháng.

![Tạo và sửa mã giảm giá](so-do/hinh/11-ma-giam-gia.svg)

| Trường | Nghĩa |
|---|---|
| `percent` | Giảm 1 tới 90%, chỉ tính trên tiền hàng, không giảm phí giao |
| `max_uses` | Tổng số lượt |
| `per_user_limit` | Số lượt mỗi khách, để trống là không giới hạn |
| Hạn, bật/tắt | Khi nào còn dùng được |

**Luật**

- Sửa được phần trăm, số lượt, hạn. **Không** đổi được chữ của mã và không xoá được, vì đơn cũ còn ghi mã đó.
- Muốn dừng sớm thì tắt, hoặc đặt hạn về quá khứ.

Lúc khách dùng mã thì xem [UC-19](#uc-19-báo-giá-và-dùng-mã) và [UC-20](#uc-20-đặt-hàng).

**Đọc code: sửa mã**, `modules/order/services/promo-code-admin.service.ts`

```ts
const current = await lockPromoCodeById(id, tx)                          // ①
if (current === null) throw notFound('mã giảm giá')
const { version, ...changes } = input
assertVersion(current.version, version)                                  // ②
if (input.maxUses !== undefined && input.maxUses < current.usedCount) {  // ③
  throw fieldError('maxUses', `Đã có ${current.usedCount} lượt dùng`)
}
const promo = await updatePromoCodeById(id, changes, tx)
…
const before = pickChanged(current, changes)                             // ④
```

- ① Khoá mã. Khách đang đặt hàng bằng mã này phải đợi vài mili giây, nên con số `usedCount` đọc được là con số thật.
- ② Form của Phúc có đang nhìn bản mới nhất không?
- ③ Đã có 40 người dùng thì không hạ tổng lượt xuống 30 được.
- ④ Nhật ký chỉ ghi những trường **thật sự đổi**, đọc lại dễ hơn nhiều.

**Khi trục trặc**

| Chuyện gì | Hệ thống làm gì |
|---|---|
| Tạo trùng mã | `UNIQUE` chặn, trả `PROMO_CODE_TAKEN` ngay ô nhập |
| Hai người cùng sửa | Người sau nhận `VERSION_CONFLICT` |
| Đổi 10% thành 20% khi khách đang ở trang thanh toán | Khách nhận `PRICE_CHANGED` và xem lại tổng tiền. Đơn cũ giữ nguyên số đã giảm |

**Về nhật ký.** Mọi thao tác ghi trong chương này đều gọi `recordAudit` **trong cùng transaction**: ai, làm gì, trước ra sao, sau ra sao. Thao tác bị huỷ thì không có dòng nhật ký thừa.

**Database**

`POST /admin/promo-codes`, `PATCH …/{id}` · bảng `promo_codes`, `audit_logs`

```sql
INSERT INTO promo_codes (code, percent, max_uses, per_user_limit, expires_at, is_active)
  VALUES ('CHAY10', 10, 100, 1, $1, true);                             -- [Prisma] code UNIQUE
SELECT id FROM promo_codes WHERE id = $1 FOR NO KEY UPDATE;            -- [tay] khoá khi sửa
```

---

## 2. Thứ Ba: Minh dạo hàng

19:30, Minh mở trang trên điện thoại. Chưa có tài khoản. Cả chương này chỉ **đọc** dữ liệu, không ghi gì.

### UC-07. Xem danh sách, lọc, sắp xếp

| Bản đồ | |
|---|---|
| **Gọi** | `GET /products`, `GET /products/facets` |
| **Code API** | Module `catalog`: `http/product.controller.ts` → `services/product.service.ts` → `repositories/product.repository.ts` |
| **Code web** | `app/routes/products/product-list-page.tsx` |
| **Kỹ thuật** | [Cache, single-flight](#1110-cache-và-single-flight) · [Index](#1114-index) · [Phân trang](#1115-phân-trang-offset-và-keyset) |

**Tình huống.** Minh chọn Giày chạy, size 42, màu đen, giá tăng dần.

**Luồng**

1. Mỗi lần Minh chọn bộ lọc, web ghi lựa chọn lên URL:

   ```
   /san-pham?category=giay-chay&size=42&color=BLACK&sort=price_asc&page=1
   ```

2. Web gọi `GET /products` với các tham số đó.
3. Server đếm tổng số kết quả và lấy đúng một trang (24 ô).
4. Web gọi thêm `GET /products/facets` để hiện con số cạnh mỗi ô lọc.

Vì bộ lọc nằm trên URL, gửi link cho bạn bè hay bấm Back đều ra đúng màn hình.

![Lọc, sắp xếp và phân trang](so-do/hinh/12-loc-san-pham.svg)

**Đọc code**

```ts
const [total, rows] = await Promise.all([                              // ①
  countProducts(filters),                                              // ②
  findProductCards(filters, { sort, soldSince }, pageWindow({ page, limit })),  // ③
])
```

- ① Chạy hai câu cùng lúc cho nhanh.
- ② Đếm có bao nhiêu kết quả, để biết số trang.
- ③ Lấy 24 ô của trang đang xem.

Câu SQL ở ③ đi theo ba bước:

```sql
WITH ranked AS (          -- bước 1: lọc, đánh số thứ tự theo cách sắp
  SELECT c.id, row_number() OVER (ORDER BY …) AS position
  FROM colorways c JOIN products p ON p.id = c.product_id
  WHERE …
), page AS (              -- bước 2: cắt đúng một trang, mới chỉ có id
  SELECT id, position FROM ranked ORDER BY position LIMIT 24 OFFSET 0
)
SELECT …                  -- bước 3: giờ mới lấy ảnh, giá, các màu cho 24 id đó
FROM page JOIN colorways c ON c.id = page.id …
```

**Vì sao cắt trang trước rồi mới lấy chi tiết.** Hình dung bạn cần 24 cuốn sách đầu tiên của thư viện, kèm bìa và mục lục.

- Cách dở: photo bìa và mục lục của **cả 2.000 cuốn**, xếp theo giá, lấy 24 tờ trên cùng.
- Cách hay: ghi mã và giá của 2.000 cuốn, xếp, lấy 24 mã, rồi photo đúng 24 cuốn.

Việc đắt nhất (gom ảnh và các màu) chạy 24 lần thay vì 2.000 lần.

**Vì sao mọi cách sắp đều kết thúc bằng `c.id`.** Có 30 đôi cùng giá 2.000.000₫. Nếu chỉ sắp theo giá, database được quyền trả chúng theo thứ tự bất kỳ, mỗi lần một khác: đôi X hiện ở cả trang 1 lẫn trang 2, còn đôi Y biến mất. Thêm `c.id` làm tiêu chí cuối thì thứ tự luôn cố định.

**Luật lọc và sắp**

- Lọc size 42 nghĩa là size 42 **còn hàng**, không chỉ là "có làm size 42".
- "Bán chạy" tính từ các đơn đã giao trong 30 ngày.

**Con số cạnh mỗi ô lọc.** Mỗi nhóm lọc được đếm khi **bỏ qua lựa chọn của chính nó**. Minh đang chọn màu Đen, nhóm màu vẫn hiện "Trắng (12)", để Minh biết chọn thêm Trắng sẽ được gì.

**Database**

`GET /products`, `GET /products/facets` · bảng `colorways`, `products`, `skus`, `categories` · không cần đăng nhập

```sql
-- [tay] đếm tổng
SELECT count(*) FROM colorways c JOIN products p ON p.id = c.product_id
WHERE p.is_active AND c.is_active
  AND p.category_id IN (                       -- chọn danh mục cha thì gồm cả con
    WITH RECURSIVE tree AS (
      SELECT id FROM categories WHERE slug = ANY($1)
      UNION
      SELECT child.id FROM categories child JOIN tree ON child.parent_id = tree.id
    ) SELECT id FROM tree)
  AND EXISTS (SELECT 1 FROM skus k             -- lọc size = size đó CÒN HÀNG
              WHERE k.colorway_id = c.id AND k.is_active AND k.stock > 0 AND k.size = ANY($2))
  AND c.colors && $3::color_family[]           -- && nghĩa là "có chung ít nhất một màu"
  AND COALESCE(c.sale_price, c.price) >= $4;   -- giá đang bán
```

Câu đếm facets đọc dữ liệu **một lần** rồi đếm 7 kiểu:

```sql
WITH m AS MATERIALIZED (       -- [tay] mỗi dòng kèm cờ ok_color, ok_size… (khớp bộ lọc nào)
  SELECT c.id, p.gender, …, (điều kiện màu) AS ok_color, (điều kiện size) AS ok_size …
  FROM colorways c JOIN products p ON p.id = c.product_id WHERE …
)
SELECT
  (SELECT count(*) FROM m WHERE ok_color AND ok_size AND …) AS total,
  (SELECT … FROM m WHERE ok_size AND … GROUP BY gender)      AS gender,   -- bỏ cờ giới tính
  (SELECT … FROM m CROSS JOIN LATERAL unnest(m.colors) AS color
    WHERE ok_size AND … GROUP BY color)                     AS color     -- bỏ cờ màu
```

### UC-08. Tìm kiếm

| Bản đồ | |
|---|---|
| **Gọi** | `GET /products?q=giay chay den` |
| **Code API** | Module `catalog`: `http/product.controller.ts` → `services/product.service.ts` → `repositories/product.repository.ts` |
| **Code web** | `features/catalog/components/search-suggestions.tsx` |
| **Kỹ thuật** | [Cache, single-flight](#1110-cache-và-single-flight) · [Index](#1114-index) |

**Tình huống.** Minh gõ `giay chay den`, không dấu.

**Vấn đề cần giải.** Chữ "giày chạy" nằm ở bảng danh mục, "đen" nằm ở bảng phối màu, tên mẫu nằm ở bảng sản phẩm. Lại còn phải khớp dù khách gõ không dấu.

**Cách giải: ba bước, mỗi bước một việc.**

![Tìm kiếm trong ba bước](so-do/hinh/13-tim-kiem.svg)

| Bước | Ở đâu | Việc |
|---|---|---|
| Hiểu | `models/search-query.ts` | Đổi từ đồng nghĩa, bỏ từ thừa, tách size |
| Khớp | cột `search_text` | Từ nào cũng phải có; gõ sai một chữ vẫn nhận |
| Xếp | `nameScore` | Khớp tên đứng trước, hoà mới theo nổi bật |

Kết quả sai thì biết ngay sửa ở đâu: hiểu nhầm sửa bước 1, tìm sót sửa bước 2, sai thứ tự sửa bước 3.

**Bước 1. Hiểu câu.** Hàm thuần, không chạm database:

| Khách gõ | Hiểu thành |
|---|---|
| `giày màu đen size 42` | từ `giay`, `den`; size 42 còn hàng |
| `quần đùi` | từ `quan`, `short` |
| `ba lô` | từ `balo`. So lúc còn dấu, nên không lẫn với "áo ba lỗ" |
| `quần áo nữ` | danh mục Quần áo; giới tính nữ hoặc unisex |
| `áo dưới 500k`, `giày từ 3 đến 4 triệu` | từ `ao`, `giay`; khoảng giá bán |
| `pace runner 2` | giữ nguyên: số chỉ là size khi đứng sau chữ "size" hay "cỡ", chỉ là giá khi có đơn vị hay đủ lớn |

Khách tìm hụt một cách gọi mới thì thêm một dòng vào bảng `PHRASES`.

**Bước 2. Khớp.** Mỗi phối màu có một cột `search_text` gom mọi chữ liên quan, đã bỏ dấu:

```
 stride airflow tim den saw-002 chay bo giay nu chay bo
```

| | Tính lúc khách tìm | Chuẩn bị sẵn trong `search_text` |
|---|---|---|
| Mỗi lần tìm | Nối nhiều bảng, bỏ dấu từng chữ của từng dòng | Đọc một cột |
| Dùng được index | Khó | Được |
| Cái giá | | Tốn thêm chỗ, phải cập nhật khi tên đổi |

**Đọc code**, `modules/catalog/repositories/product-search.repository.ts`

```ts
const exact = Prisma.sql`c.search_text LIKE ${startsWord(word)}`                          // ①
if (!CAN_BE_TYPO.test(word)) return exact                                                // ②
return Prisma.sql`(${exact} OR (
  NOT EXISTS (SELECT 1 FROM colorways any_c WHERE any_c.search_text LIKE ${startsWord(word)})  -- ③
  AND EXISTS (
    SELECT 1 FROM string_to_table(c.search_text, ' ') AS known(word)
    WHERE levenshtein_less_equal(known.word, ${word}, 1) <= 1                                 -- ④
  )
))`
```

- ① So từ **đầu từ**: `'% ao%'`. Nhờ dấu cách phía trước, gõ "áo" không ra "cổ c**ao**". `escapeLikePattern` xử lý `%` và `_`: khách gõ "50%" thì tìm đúng chữ "50%".
- ② Từ ngắn và mã có số thì không đoán: `saf-001` với `saf-002` là hai món khác nhau.
- ③ Chỉ coi là gõ sai khi **cả kho không có từ đó**. Gõ đúng thì không bao giờ lẫn hàng lạ.
- ④ `levenshtein` đếm số chữ phải sửa để từ này thành từ kia: "stiker" → "striker" là 1.

**Vì sao không dùng `pg_trgm` cho gõ sai?** Nó chấm điểm giống nhau theo từng bộ ba ký tự. Đã đo trên các lỗi gõ tạo từ chính tên hàng, ngưỡng 0,45:

| Lỗi một chữ | `pg_trgm` nhận ra | `levenshtein` ≤ 1 nhận ra |
|---|---|---|
| Thiếu | 77% | 100% |
| Lặp | 100% | 100% |
| Sai | 66% | 100% |
| Đảo hai chữ | 39% | 0% |

`pg_trgm` còn làm "striekr" ra gần như cả cửa hàng, vì nó cũng giống chữ "Stride" có trong gần như mọi tên.

`Prisma.sql` ghép các mảnh SQL **mà vẫn giữ giá trị ở dạng tham số**. Ghép bằng cộng chuỗi thường thì khách gõ `'; DROP TABLE` là có chuyện.

**Bước 3. Xếp.** Đếm số từ nằm trong **tên** mẫu. Gõ "balo" thì Balo Commuter (tên có "balo") đứng trước túi trống (chỉ danh mục "Balo & túi" có). Khách tự chọn sắp theo giá thì theo giá.

**Ai cập nhật `search_text`?** Trigger trong database, không phải code. Để code làm thì chỉ cần một chỗ quên gọi là khách tìm ra tên cũ.

```sql
CREATE TRIGGER colorways_search_text
  BEFORE INSERT OR UPDATE OF name, style_code, product_id, search_text ON "colorways"
  FOR EACH ROW EXECUTE FUNCTION set_colorway_search_text();
```

Đổi tên sản phẩm, danh mục, môn hay gắn môn khác thì sao, khi chúng nằm ở bảng khác? Trigger ở các bảng đó ghi `search_text = ''` cho các phối màu liên quan. Lần ghi đó đánh thức trigger ở trên, và chuỗi được tính lại từ đầu.

**Vì sao không dùng công cụ tìm kiếm riêng.** Vài nghìn phối màu thì PostgreSQL đủ sức. Thêm một hệ thống là thêm một chỗ phải đồng bộ và một thứ có thể hỏng. Đổi lại, bảng từ đồng nghĩa phải tự thêm, và gõ đảo hai chữ cái ("striekr") thì không nhận ra.

**Database**

`GET /products?q=giay chay den`

```sql
SELECT … FROM colorways c JOIN products p ON p.id = c.product_id
WHERE c.search_text LIKE '% den%'                                      -- mỗi từ một điều kiện
  AND c.search_text LIKE '% giay%'
  AND c.search_text LIKE '% chay%'        -- từ dài từ 5 chữ cái thì thêm nhánh gõ sai
ORDER BY <số từ khớp tên> DESC, c.featured_rank …;

-- index giúp LIKE '%…%' không phải quét cả bảng lớn
CREATE INDEX colorways_search_text_idx ON colorways USING GIN (search_text gin_trgm_ops);
```

### UC-09. Xem chi tiết sản phẩm

| Bản đồ | |
|---|---|
| **Gọi** | `GET /products/{slug}`, `GET /products/pairings` |
| **Code API** | Module `catalog`: `http/product.controller.ts` → `services/product.service.ts` → `repositories/product-detail.repository.ts`, `repositories/pairing.repository.ts` |
| **Code web** | `app/routes/products/product-detail-page.tsx` |
| **Kỹ thuật** | [Cache, single-flight](#1110-cache-và-single-flight) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) |

**Tình huống.** Minh bấm vào đôi Stride Runner.

![Trang chi tiết sản phẩm](so-do/hinh/14-chi-tiet-san-pham.svg)

**Luồng**

1. Web gọi `GET /products/{slug}`.
2. Server tìm sản phẩm đang bán, kèm phối màu, ảnh, size.
3. Dựng đường dẫn "Trang chủ / Giày / Giày chạy".
4. Gợi ý "có thể bạn cũng thích" được gọi **riêng**, để phần chính hiện trước.

**Đọc code**

```ts
const product = await findActiveProductBySlug(slug, now)              // ①
if (product === null || product.colorways.length === 0) {             // ②
  throw notFound('sản phẩm')
}
const path = categoryPath(await findAllCategories(), product.categoryId)  // ③
```

- ① Chỉ tìm sản phẩm đang bật.
- ② Đã ẩn hoặc không còn màu nào bán thì trả `404`, như chưa từng có.
- ③ Đi ngược từ danh mục con lên cha để dựng đường dẫn.

**Vì sao không hiện số tồn.** Khách chỉ thấy **còn / sắp hết / hết**. Số tồn thật là thông tin đối thủ muốn biết.

Minh thấy size 42: **sắp hết**.

**Database**

`GET /products/{slug}`, `GET /products/pairings` · lỗi `NOT_FOUND`

```sql
SELECT … FROM products WHERE slug = $1 AND is_active;                  -- [Prisma] kèm colorways, ảnh, skus
SELECT id, parent_id, name, slug FROM categories;                      -- [Prisma] dựng breadcrumb

-- [tay] gợi ý phối cùng: chung môn thể thao, khác danh mục, còn hàng
WITH chosen AS (SELECT id, category_id, gender FROM products WHERE slug = ANY($1)),
matches AS (
  SELECT ps.product_id, count(DISTINCT ps.sport_id) AS shared
  FROM product_sports ps
  WHERE ps.sport_id IN (SELECT sport_id FROM product_sports
                        WHERE product_id IN (SELECT id FROM chosen))
  GROUP BY ps.product_id)
SELECT … FROM matches m JOIN products p ON p.id = m.product_id …
ORDER BY m.shared DESC, c.released_at DESC, p.id LIMIT $2;
```

### UC-10. Bỏ vào giỏ khi chưa đăng nhập

| Bản đồ | |
|---|---|
| **Gọi** | `POST /cart/preview` |
| **Code API** | Module `cart`: `http/cart.controller.ts` → `services/cart.service.ts` → `repositories/cart.repository.ts` |
| **Code web** | `features/cart/stores/guest-cart.ts`, `features/cart/api/use-cart.ts` |
| **Kỹ thuật** | [Tránh N+1](#1113-n1) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) · [Kiểm ở biên](#1120-kiểm-dữ-liệu-ở-biên) |

**Tình huống.** Minh chưa có tài khoản nhưng cứ bấm "Thêm vào giỏ".

![Giỏ khi chưa đăng nhập](so-do/hinh/15-gio-tam.svg)

**Luồng**

1. Web lưu giỏ tạm **trong trình duyệt**, chỉ gồm mã size (`skuId`) và số lượng.
2. Khi mở trang giỏ, web gửi danh sách đó tới `POST /cart/preview`.
3. Server tra giá, tên, ảnh, tình trạng và tính tổng.

**Giỏ tạm nằm ở đâu?** Trong `localStorage` của trình duyệt, file `features/cart/stores/guest-cart.ts`:

```json
[{ "skuId": "…", "quantity": 1 }]
```

```ts
const STORAGE_KEY = 'stride.guest-cart.v1'
…
if (Array.isArray(parsed)) lines = parsed.filter(isLine).slice(0, MAX_CART_LINES)
```

| Tình huống | Chuyện gì xảy ra |
|---|---|
| Đóng trình duyệt, mai mở lại | Giỏ còn nguyên |
| Đổi sang máy khác, chưa đăng nhập | Không có giỏ, vì dữ liệu nằm ở máy cũ |
| Ai đó sửa tay thành dữ liệu rác | Dòng sai bị lọc bỏ, hỏng hẳn thì coi như giỏ trống |
| Mở hai tab | Tab này thêm, tab kia thấy ngay nhờ sự kiện `storage` |

Chỉ lưu mã và số lượng, **không lưu giá**. Lưu giá là tự tạo ra một con số sẽ cũ.

**Đọc code phía server**

```ts
for (const { skuId, quantity } of items) {
  const sku = skus.get(skuId)
  if (sku === undefined) missing.push(skuId)    // ① mã không còn tồn tại
  else rows.push({ quantity, sku })             // ② còn thì đưa vào giỏ để tính
}
return { ...toCart(rows), missing }
```

**Vì sao trình duyệt không tự tính tiền.** Giá có thể đã đổi từ lúc bỏ giỏ, và dữ liệu trong trình duyệt ai cũng sửa được. Chỉ có một công thức, tính ở một nơi là server.

**Database**

`POST /cart/preview` · chỉ đọc, không ghi gì

```sql
SELECT k.id, k.size, k.stock, k.is_active, c.price, c.sale_price, p.name, …   -- [Prisma]
FROM skus k JOIN colorways c ON c.id = k.colorway_id JOIN products p ON p.id = c.product_id
WHERE k.id IN ($1, $2);
```

---

## 3. Minh lập tài khoản

Muốn mua phải có tài khoản. Chương này trả lời ba câu: **bạn là ai**, **bạn có còn là bạn không**, và **bạn được làm gì**.

### Hai loại token, đọc trước khi vào

Đăng nhập xong, server không bắt gửi mật khẩu ở mỗi lần bấm. Nó phát hai "thẻ":

| | Access token | Refresh token |
|---|---|---|
| Ví như | Vé vào cổng trong ngày | Thẻ hội viên để đổi vé mới |
| Là gì | Chuỗi có chữ ký (JWT) | Chuỗi ngẫu nhiên, database giữ bản băm |
| Sống | 15 phút | 7 ngày, gia hạn mỗi lần dùng, tối đa 30 ngày |
| Cất ở | Bộ nhớ của trang | Cookie `HttpOnly`, `Secure`, `SameSite=Strict` |
| Thu hồi sớm được | Không | Được |

- Access token kiểm bằng chữ ký, không cần hỏi database, nên nhanh. Đổi lại không thu hồi được, vì vậy phải ngắn hạn.
- Refresh token bù chỗ đó: nằm trong database nên thu hồi được.
- `HttpOnly` khiến JavaScript không đọc được cookie, kẻ chèn được mã vào trang cũng không lấy được refresh token.
- Access token đi bằng header `Authorization`, trang web khác không lợi dụng được (chống CSRF).

### UC-11. Đăng ký và xác minh email

| Bản đồ | |
|---|---|
| **Gọi** | `POST /auth/register`, `POST /auth/verify-email` |
| **Code API** | Module `account`: `http/auth.controller.ts` → `services/auth.service.ts`, `services/email-verification.service.ts` → `repositories/user.repository.ts` |
| **Code web** | `app/routes/auth/register-form.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Outbox](#116-outbox) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Xếp hàng có trần](#1112-xếp-hàng-có-trần) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Minh tạo tài khoản.

**Luồng**

![Đăng ký và xác minh email](so-do/hinh/16-dang-ky.svg)

1. Minh điền họ tên, email, mật khẩu.
2. Server kiểm IP này chưa đăng ký quá nhiều, email chưa ai dùng.
3. Băm mật khẩu.
4. Một transaction: tạo tài khoản, ghi phiếu "cần gửi link xác minh", mở phiên đăng nhập.
5. Minh vào được ngay. Worker gửi email sau.
6. Minh bấm link trong email, tài khoản được đánh dấu đã xác minh.

**Đọc code**

```ts
await guardAttempt('register', clientKey(client.ip), now)                          // ①
if ((await findUserByEmail(input.email)) !== null) {                               // ②
  throw fieldError('email', EMAIL_TAKEN.detail, EMAIL_TAKEN.code)
}
const passwordHash = await hashPassword(input.password)                            // ③
const create = () =>
  runInTransaction(async (db) => {
    const data = { email: input.email, fullName: input.fullName, passwordHash }
    const user = await insertUser(data, db)                                        // ④
    await queueEmailVerification(user.id, now, db)                                 // ⑤
    return startSession({ user, client, now, db })                                 // ⑥
  })
return uniqueConflict(create, { email: EMAIL_TAKEN })                              // ⑦
```

- ① Mỗi IP tối đa 20 lần đăng ký một giờ.
- ② Email đã có thì báo ngay, khỏi tốn công băm.
- ③ Băm mật khẩu. Database không bao giờ giữ mật khẩu gốc.
- ④ Tạo tài khoản. Vai trò luôn là `CUSTOMER`, không có đường nào đưa vai trò từ request vào.
- ⑤ Ghi phiếu gửi link xác minh.
- ⑥ Đăng ký xong là đăng nhập luôn.
- ⑦ Hai người đăng ký cùng email cùng lúc đều lọt qua ②. Ràng buộc `UNIQUE` chặn người sau, hàm này đổi lỗi đó thành "email đã dùng".

**Vì sao băm chậm.** Stride dùng argon2id (19 MiB bộ nhớ, 2 vòng). Cố ý chậm để nếu lộ database thì dò mật khẩu rất tốn. Mặt trái: mỗi lần băm chiếm trọn một nhân CPU, nên số lượt băm cùng lúc bị giới hạn, hàng chờ 32, quá thì trả `503`.

**Link xác minh.** Worker sinh token ngay trước khi gửi, database chỉ giữ bản băm, link sống 24 giờ. Token nằm sau dấu `#` trên link nên trình duyệt không gửi nó lên server, và nó không lọt vào log. Gõ nhầm email thì sửa được khi chưa xác minh: hỏi lại mật khẩu, huỷ link cũ, gửi link mới. Chưa nhận được thư thì bấm gửi lại ở trang tài khoản (`POST /me/email-verification`), cũng có giới hạn số lần.

**Database**

`POST /auth/register`, `POST /auth/verify-email` · bảng `users`, `password_resets`, `outbox_events`, `refresh_tokens` · lỗi `EMAIL_TAKEN`, `TOO_MANY_REQUESTS`

```sql
SELECT id FROM users WHERE email = $1;                                 -- [Prisma] email kiểu citext: không phân biệt hoa thường
BEGIN;
INSERT INTO users (email, full_name, password_hash, role) VALUES ($1, $2, $3, 'CUSTOMER');
INSERT INTO password_resets (user_id, purpose, expires_at) VALUES ($4, 'VERIFY_EMAIL', $5);  -- chưa có token
INSERT INTO outbox_events (type, payload) VALUES ('EMAIL_LINK_REQUESTED', '{"tokenId": …}');
INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at, …) VALUES (…);
COMMIT;

-- worker, ngay trước khi gửi: giờ mới sinh token, chỉ lưu BẢN BĂM
UPDATE password_resets SET token_hash = $1, sent_at = now() WHERE id = $2;
```

### UC-12. Đăng nhập

| Bản đồ | |
|---|---|
| **Gọi** | `POST /auth/login` |
| **Code API** | Module `account`: `http/auth.controller.ts` → `services/auth.service.ts`, `services/session.service.ts` → `repositories/refresh-token.repository.ts` |
| **Code web** | `app/routes/auth/login-page.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Xếp hàng có trần](#1112-xếp-hàng-có-trần) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Hôm sau Minh đăng nhập lại.

**Luồng**

![Đăng nhập](so-do/hinh/17-dang-nhap.svg)

1. Cộng bộ đếm số lần thử.
2. Tìm tài khoản theo email, kiểm mật khẩu.
3. Nếu bật hai lớp thì kiểm mã.
4. Đúng thì xoá bộ đếm, phát hai token.

**Đọc code**

```ts
await guardAttempt('loginIp', clientKey(client.ip), now)                           // ①
await guardAttempt('login', emailAndClient(input.email, client.ip), now)
await guardAttempt('loginEmail', input.email.toLowerCase(), now)
const user = await findUserByEmail(input.email)
const passwordOk = await verifyPassword(
  user?.passwordHash ?? (await getDummyHash()),                                    // ②
  input.password,
)
if (user === null || !passwordOk) throw invalidCredentials()                       // ③
await assertSecondFactor(user.id, input.code, now)                                 // ④
await clearLoginAttempts(input.email, client.ip)
return withUserLock(user.id, async (db) => {
  const current = await findUserById(user.id, db)
  if (current?.passwordHash !== user.passwordHash) throw invalidCredentials()      // ⑤
  return startSession({ user: current, client, now, db })
})
```

- ① Đếm trước, theo ba cách (bảng dưới).
- ② Email không tồn tại vẫn băm với một chuỗi giả.
- ③ Sai email hay sai mật khẩu đều trả cùng một câu.
- ④ Kiểm mã 6 số nếu có bật.
- ⑤ Trong lúc băm, mật khẩu có thể vừa bị đổi. Đọc lại dưới khoá để không mở phiên bằng mật khẩu cũ.

| Bộ đếm | Mức | Chống ai |
|---|---|---|
| Cặp email + IP | 5 lần / 15 phút | Người dò mật khẩu. Người lạ cũng không khoá được tài khoản của bạn |
| Email | 100 lần / giờ | Người dò từ nhiều máy |
| IP | 100 lần / 15 phút | Một máy thử hàng loạt email |

IPv6 được gộp theo dải `/64`, vì một thuê bao có cả dải địa chỉ.

**Vì sao đếm trước khi kiểm mật khẩu.** Nếu kiểm sai rồi mới đếm, kẻ gian gửi 500 request cùng một lúc:

```mermaid
flowchart TB
    R[500 request đến cùng lúc] --> C[cả 500 đọc bộ đếm = 0]
    C --> H[cả 500 được thử mật khẩu]
    H --> D[xong mới cộng bộ đếm: quá muộn]
```

Cộng trước thì mỗi request nhận một số thứ tự, từ số 6 trở đi bị chặn ngay, chưa tốn công băm.

**Vì sao phải băm cả khi email lạ.** Nếu email lạ được trả lời ngay còn email thật mất thêm thời gian băm, chỉ cần bấm đồng hồ là biết email nào đã đăng ký.

**Database**

`POST /auth/login` · lỗi `INVALID_CREDENTIALS`, `TWO_FACTOR_REQUIRED`, `ACCOUNT_LOCKED`, `TOO_MANY_REQUESTS`

Ba bộ đếm nằm ở Redis, không ở database.

```sql
SELECT id, password_hash, role, locked_at FROM users WHERE email = $1;  -- [Prisma]
BEGIN;
SELECT id FROM users WHERE id = $2 FOR NO KEY UPDATE;                   -- [tay]
SELECT password_hash FROM users WHERE id = $2;                          -- đọc lại: còn đúng mật khẩu đó?
INSERT INTO refresh_tokens (user_id, token_hash, family_id, family_created_at, expires_at, user_agent, ip)
  VALUES (…);
COMMIT;
```

### UC-13. Giữ phiên và đăng xuất

| Bản đồ | |
|---|---|
| **Gọi** | `POST /auth/refresh`, `POST /auth/logout` |
| **Code API** | Module `account`: `http/auth.controller.ts`, `http/refresh-cookie.ts` → `services/session.service.ts` → `repositories/refresh-token.repository.ts` |
| **Code web** | `lib/api-client.ts` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Cache, single-flight](#1110-cache-và-single-flight) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Minh mở trang quá 15 phút. Access token hết hạn, nhưng Minh không phải đăng nhập lại.

**Luồng**

1. Web gọi `POST /auth/refresh`, trình duyệt tự gửi kèm cookie.
2. Server thu hồi refresh token cũ, cấp token mới.
3. Các token nối nhau thành một **chuỗi** (family), ứng với một lần đăng nhập.

```
token 1 (đã thu hồi) → token 2 (đã thu hồi) → token 3 (đang sống)
```

Đăng xuất là thu hồi chuỗi đó.

**Vì sao mỗi lần dùng lại đổi token.** Nếu token dùng mãi được, kẻ trộm chép một lần là vào mãi mà bạn không hề biết. Đổi liên tục thì sớm muộn cũng lộ:

![Giữ phiên và phát hiện trộm token](so-do/hinh/18-lam-moi-token.svg)

```mermaid
sequenceDiagram
    participant M as Minh
    participant K as Kẻ trộm
    participant S as Server
    K->>K: chép được token 1
    M->>S: token 1
    S-->>M: token 2 (token 1 bỏ)
    K->>S: token 1
    Note over S: token đã bỏ mà vẫn có người dùng
    S-->>K: từ chối, huỷ cả chuỗi
```

Server không biết bên nào là chủ thật, nên huỷ cả chuỗi, cả hai phải đăng nhập lại. Thiết bị khác của Minh không bị ảnh hưởng.

**Ngoại lệ 20 giây.** Minh mở hai tab, cả hai xin token mới cùng lúc. Tab chậm hơn gửi token vừa bị thay. Đó không phải trộm.

**Đọc code**

```ts
const active = await revokeIfActive({ id: token.id }, now, tx)                          // ①
if (!active && !(justReplaced(token, now) && (await hasActiveToken(token.familyId, tx))))  // ②
  return null
const next = await issueSession(token.user, token, client, now, tx)                     // ③
if (active) await updateReplacedBy(token.id, next.refreshTokenId, tx)                   // ④
```

- ① Thử thu hồi token được gửi lên. `active` đúng nghĩa là token còn sống.
- ② Token đã chết thì chỉ tha khi **vừa** được thay (trong 20 giây) và chuỗi vẫn còn token sống. Đã đăng xuất thì không còn token sống, nên không được tha.
- ③ Cấp token mới, cùng chuỗi.
- ④ Nhớ token cũ được thay bởi token nào.

Đây là một đánh đổi có chủ ý: kẻ trộm dùng token đúng trong 20 giây đó sẽ lọt, nhưng người dùng thật không bị đá ra vô cớ.

**Database**

`POST /auth/refresh`, `POST /auth/logout` · bảng `refresh_tokens` · lỗi `UNAUTHENTICATED`, `TOKEN_REUSED`

```sql
SELECT * FROM refresh_tokens WHERE token_hash = $1;                     -- [Prisma] tìm bằng bản băm
BEGIN;
SELECT id FROM users WHERE id = $2 FOR NO KEY UPDATE;                   -- [tay]
UPDATE refresh_tokens SET revoked_at = now()
  WHERE id = $3 AND revoked_at IS NULL;                                 -- [Prisma] 1 dòng = mình thu hồi được
INSERT INTO refresh_tokens (…, family_id) VALUES (…, $4);               -- token mới, cùng family
UPDATE refresh_tokens SET replaced_by_id = $5 WHERE id = $3;
COMMIT;

-- ân hạn 20 giây: câu UPDATE trên trả 0 dòng nhưng token vừa mới được thay (hai tab cùng xin)
SELECT count(*) FROM refresh_tokens WHERE family_id = $4 AND revoked_at IS NULL;  -- chuỗi còn sống thì cấp tiếp

-- phát hiện dùng lại: huỷ cả family
UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $4 AND revoked_at IS NULL;
```

### UC-14. Quên mật khẩu

| Bản đồ | |
|---|---|
| **Gọi** | `POST /auth/forgot-password`, `POST /auth/reset-password` |
| **Code API** | Module `account`: `http/auth.controller.ts` → `services/password-reset.service.ts`, `services/email-link.service.ts` → `repositories/email-token.repository.ts` |
| **Code web** | `app/routes/auth/reset-password-page.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Outbox](#116-outbox) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Hà quên mật khẩu.

**Luồng**

![Quên mật khẩu](so-do/hinh/19-quen-mat-khau.svg)

1. Hà nhập email.
2. Server **luôn trả cùng một câu**: "Nếu email này có tài khoản, bạn sẽ nhận được liên kết".
3. Nếu có tài khoản thật, worker gửi link sống 30 phút.
4. Hà bấm link, đặt mật khẩu mới.

**Đọc code**

```ts
const inbox = email.toLowerCase()
if ((await countAttempt('forgotPassword', inbox, now)) !== null) return           // ①
if ((await countAttempt('forgotPasswordDaily', inbox, now)) !== null) return
const user = await findUserByEmail(email)
if (user === null) return                                                          // ②
```

- ① Quá giới hạn thì lặng lẽ dừng.
- ② Email lạ cũng lặng lẽ dừng.

Cả ba đường (quá giới hạn, email lạ, gửi thật) nhìn từ ngoài giống hệt nhau. Không ai dò được email nào có tài khoản, và không ai dội thư vào hộp người khác được.

**Đọc code: đặt mật khẩu mới**

```ts
const usable = { tokenHash: hashToken(token), purpose } as const                       // ①
if ((await findUsableTokenUserId(usable, now)) === null) throw invalid()               // ②
const passwordHash = await hashPassword(newPassword)                                   // ③
const change = async (userId: string, tx: Db) => {
  await updateUserPassword(userId, passwordHash, tx)
  await markEmailVerified(userId, now, tx)
  await revokeUserTokens({ userId }, now, tx)
  await insertOutboxEvent(passwordChanged(userId), tx)
  …
}
if (!(await consumeEmailToken(usable, now, change))) throw invalid()                   // ④
```

- ① Database chỉ có bản băm, nên băm token rồi mới đi tìm.
- ② Link rác thì dừng ngay, khỏi tốn một lần băm mật khẩu.
- ③ Băm **trước** khi mở transaction, vì việc này chậm.
- ④ Dùng link. Hàm này lo phần dễ sai nhất:

```ts
return withUserLock(userId, async (tx) => {
  if ((await findUsableTokenUserId(usable, now, tx)) === null) return false            // kiểm LẠI dưới khoá
  await consumeUserEmailTokens({ userId, purpose: usable.purpose }, now, tx)           // đánh dấu đã dùng
  await apply(userId, tx)                                                              // rồi mới đổi mật khẩu
  return true
})
```

**Vì sao kiểm hai lần?** Lần ② ở ngoài khoá, chỉ để loại rác cho rẻ. Hai người cùng bấm một link đều qua được lần ②. Lần trong khoá mới là lần quyết định: người thứ hai đợi, đọc lại, thấy link đã dùng.

Mẫu "kiểm sơ bên ngoài, kiểm thật bên trong khoá" xuất hiện khắp Stride: đăng nhập, xoay token, mua ngay.

**Khi bấm link:** khoá tài khoản, kiểm link lại một lần nữa, đánh dấu đã dùng, rồi mới đổi mật khẩu. Đổi xong:

- thu hồi **mọi** phiên đăng nhập;
- coi email là đã xác minh, vì Hà vừa đọc được thư;
- gửi thư báo "mật khẩu vừa đổi";
- xoá bộ đếm đăng nhập, để người vừa bị khoá tạm vào được ngay.

**Database**

`POST /auth/forgot-password`, `POST /auth/reset-password`

```sql
INSERT INTO password_resets (user_id, purpose, expires_at) VALUES ($1, 'RESET_PASSWORD', now() + '30 minutes');

BEGIN;                                                                  -- lúc bấm link
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;
SELECT user_id FROM password_resets
  WHERE token_hash = $2 AND purpose = 'RESET_PASSWORD'
    AND used_at IS NULL AND expires_at > now();                         -- kiểm lại dưới khoá
UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND purpose = 'RESET_PASSWORD' AND used_at IS NULL;
UPDATE users SET password_hash = $3 WHERE id = $1;
UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;
INSERT INTO outbox_events (type, payload) VALUES ('PASSWORD_CHANGED', …);
COMMIT;
```

### UC-15. Hồ sơ, mật khẩu, thiết bị, xoá tài khoản

| Bản đồ | |
|---|---|
| **Gọi** | `GET /me/sessions`, `DELETE /me/sessions/{id}`, `POST /me/password`, `POST /me/deletion` |
| **Code API** | Module `account`: `http/me.controller.ts`, `http/device.controller.ts` → `services/password.service.ts`, `services/device.service.ts`, `services/account-deletion.service.ts` → `repositories/account-deletion.repository.ts` |
| **Code web** | `app/routes/account/account-page.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) |

**Tình huống.** Minh vào trang tài khoản.

![Trang tài khoản: việc nào cần gì](so-do/hinh/20-tai-khoan.svg)

| Việc | Cần gì | Kết quả |
|---|---|---|
| Đổi mật khẩu | Mật khẩu hiện tại, có giới hạn lần thử | Đăng xuất các máy khác |
| Xem thiết bị | | Danh sách các chuỗi token còn sống |
| Đăng xuất máy khác | | Thu hồi chuỗi của máy đó |
| Xoá tài khoản | Mật khẩu | Ẩn danh tài khoản |

**Đọc code.** Đăng xuất mọi máy khác:

```ts
await withUserLock(userId, (tx) =>
  revokeUserTokens({ userId, familyId: { not: currentId } }, now, tx),
)
```

Thu hồi mọi token của Minh, **trừ** chuỗi đang dùng (`not: currentId`).

**Xoá tài khoản**

- Bị từ chối (`ACCOUNT_IN_USE`) nếu còn đơn đang chạy, yêu cầu trả hàng đang mở, hay chuyện tiền chưa xong: chờ hoàn, bị thu hai lần, giao dịch đang bị nghi, hoặc giao dịch chưa quá 24 giờ mà VNPay còn có thể báo tiền về.
- Nhân viên không tự xoá được.
- Dòng tài khoản **không bị xoá** mà được **ẩn danh**: đổi email và tên thành giá trị giả, xoá địa chỉ, giỏ, yêu thích, phiên. Đơn hàng được giữ vì là chứng từ mua bán, và đơn cần trỏ tới một tài khoản.

**Đọc code: xoá tài khoản**, `modules/account/services/account-deletion.service.ts`

```ts
const passwordHash = await hashPassword(randomBytes(32).toString('base64url'))    // ①
await withUserLock(userId, async (tx) => {                                        // ②
  const current = await findUserById(userId, tx)
  if (current?.passwordHash !== user.passwordHash) throw wrongPassword()          // ③
  …
  if (await hasOpenBusiness(userId, now, tx)) {                                     // ④
    throw new AppError('ACCOUNT_IN_USE', { … })
  }
  await deleteAccountData({ userId, passwordHash, now }, tx)                      // ⑤
})
```

- ① Tạo một mật khẩu ngẫu nhiên không ai biết, để tài khoản đã ẩn danh không đăng nhập lại được.
- ② Khoá tài khoản. Đặt hàng cũng xin đúng khoá này, nên không có đơn mới chen vào giữa lúc kiểm và lúc xoá.
- ③ Mật khẩu vừa bị đổi ở máy khác thì dừng.
- ④ Còn đơn dang dở, còn chuyện tiền chưa rõ thì chưa cho đi. Xoá lúc này là mất email để báo hoàn tiền.
- ⑤ Xoá phiên, địa chỉ, giỏ, yêu thích, đăng ký báo hàng, và cả số tài khoản ngân hàng trong yêu cầu trả hàng cũ.

**Database**

`GET /me/sessions`, `DELETE /me/sessions/{id}`, `POST /me/password`, `POST /me/deletion` · lỗi `ACCOUNT_IN_USE`

```sql
SELECT family_id, user_agent, ip, created_at FROM refresh_tokens        -- "thiết bị" = token còn sống
  WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
  ORDER BY created_at DESC LIMIT 50;

-- [Prisma] còn việc dang dở thì không cho xoá tài khoản
SELECT count(*) FROM orders o WHERE o.user_id = $1 AND (
  o.status IN ('PENDING','CONFIRMED','SHIPPING')
  OR EXISTS (SELECT 1 FROM order_returns r WHERE r.order_id = o.id AND r.status IN ('REQUESTED','APPROVED','RECEIVED'))
  OR (o.status = 'CANCELLED' AND EXISTS (SELECT 1 FROM payments p
        WHERE p.order_id = o.id AND p.status = 'SUCCEEDED' AND p.refunded_at IS NULL))
  OR EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id           -- tiền còn có thể về
        AND p.status IN ('PENDING','EXPIRED')
        AND (p.suspect_at IS NOT NULL OR p.created_at > now() - interval '24 hours')));
-- thêm một câu đếm đơn có từ hai khoản thu chưa hoàn: bị thu hai lần

-- xoá: ẩn danh chứ không DELETE dòng user
UPDATE users SET email = 'deleted-…@deleted.invalid', full_name = 'Tài khoản đã xoá',
  email_verified_at = NULL, locked_at = now(), totp_secret = NULL WHERE id = $1;
```

### UC-16. Gộp giỏ tạm vào tài khoản

| Bản đồ | |
|---|---|
| **Gọi** | `POST /cart/merge` |
| **Code API** | Module `cart`: `http/cart.controller.ts` → `services/cart.service.ts` → `repositories/cart.repository.ts` |
| **Code web** | `features/cart/api/merge-guest-cart.ts` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Idempotency](#115-idempotency) |

**Tình huống.** Minh có 1 đôi trong giỏ tạm ([UC-10](#uc-10-bỏ-vào-giỏ-khi-chưa-đăng-nhập)). Giờ Minh đăng nhập.

**Luồng**

![Giỏ tạm nhập vào tài khoản](so-do/hinh/21-gio-hang.svg)

1. Đăng nhập xong, web gửi giỏ tạm tới `POST /cart/merge`.
2. Server khoá tài khoản, gộp vào giỏ đã lưu.
3. Web xoá giỏ tạm.

**Đọc code.** Toàn bộ việc gộp là một câu SQL (đầy đủ ở mục Database). Phần quan trọng:

```sql
INSERT INTO cart_items (cart_id, sku_id, quantity, …)
SELECT … FROM numbered
WHERE in_cart                                                        -- ① món đã có trong giỏ
  OR nth <= 20 - (SELECT count(*) FROM cart_items WHERE cart_id = …) -- ② món mới, nếu còn chỗ
ON CONFLICT (cart_id, sku_id) DO UPDATE                              -- ③ đã có thì sửa
  SET quantity = GREATEST(cart_items.quantity, EXCLUDED.quantity), updated_at = now()
```

- ① Món đã có thì luôn được cập nhật.
- ② Món mới chỉ vào khi giỏ chưa đủ 20 dòng.
- ③ Trùng món thì lấy **số lớn hơn**, không cộng.

**Vì sao không cộng dồn.** Mạng di động hay rớt: server đã gộp xong nhưng câu trả lời không về tới máy, nên web gửi lại.

| Giỏ đã lưu có 0, giỏ tạm có 1 | Cộng dồn | Lấy số lớn hơn |
|---|---|---|
| Lần 1 | 0 + 1 = 1 | max(0, 1) = 1 |
| Gửi lại | 1 + 1 = **2** (sai) | max(1, 1) = 1 |

Cách bên phải làm bao nhiêu lần cũng ra một kết quả, tức là **idempotent**.

Dòng hết hàng vẫn được đưa vào giỏ, để Minh thấy cảnh báo thay vì món hàng biến mất không lời giải thích.

**Phía web: ai ra lệnh gộp?** Không có nút nào. Lần tải giỏ **đầu tiên** sau khi đăng nhập tự làm việc đó, `features/cart/api/use-cart.ts`:

```ts
const guest = readGuestCart()
if (guest.length === 0) return fetchCart(signal)            // không có giỏ tạm: tải giỏ như thường
const { mergeGuestCart } = await import('./merge-guest-cart.ts')
return (await mergeGuestCart(client, guest)) ?? fetchCart(signal)
```

Gộp xong mới xoá giỏ tạm. Mất mạng giữa chừng thì giỏ tạm còn nguyên, lần sau gộp lại. Gộp hai lần có sao không? Không, vì server lấy số lớn hơn chứ không cộng.

**Database**

`POST /cart/merge` · bảng `carts`, `cart_items`

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;                   -- [tay]
INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING;  -- [Prisma] upsert: chưa có giỏ thì tạo
-- [tay] biến hai mảng gửi lên thành một bảng tạm rồi chèn một lần
WITH guest AS (
  SELECT g.sku_id, LEAST(g.quantity, 5) AS quantity, g.position,
        i.sku_id IS NOT NULL AS in_cart
  FROM unnest($2::uuid[], $3::int[]) WITH ORDINALITY AS g(sku_id, quantity, position)
  JOIN skus k ON k.id = g.sku_id                        -- bỏ id bịa
  LEFT JOIN cart_items i ON i.cart_id = $4 AND i.sku_id = g.sku_id
  WHERE g.quantity >= 1
), numbered AS (
  SELECT *, row_number() OVER (PARTITION BY in_cart ORDER BY position) AS nth FROM guest
)
INSERT INTO cart_items (cart_id, sku_id, quantity, created_at, updated_at)
SELECT $4, sku_id, quantity, clock_timestamp(), clock_timestamp() FROM numbered
WHERE in_cart                                            -- dòng đã có thì luôn cập nhật
  OR nth <= 20 - (SELECT count(*) FROM cart_items WHERE cart_id = $4)   -- dòng mới: còn chỗ
ON CONFLICT (cart_id, sku_id) DO UPDATE
  SET quantity = GREATEST(cart_items.quantity, EXCLUDED.quantity), updated_at = now();
COMMIT;
```

### UC-17. Sổ địa chỉ

| Bản đồ | |
|---|---|
| **Gọi** | `GET/POST /me/addresses`, `PATCH/DELETE /me/addresses/{id}` |
| **Code API** | Module `account`: `http/address.controller.ts` → `services/address.service.ts` → `repositories/address.repository.ts` |
| **Code web** | `app/routes/account/address-book-page.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) |

**Tình huống.** Minh lưu địa chỉ nhà và địa chỉ cơ quan.

![Sổ địa chỉ](so-do/hinh/22-so-dia-chi.svg)

**Luật**

- Tối đa 10 địa chỉ.
- Địa chỉ đầu tiên tự là mặc định.
- Xoá địa chỉ mặc định thì địa chỉ mới nhất lên thay.

**Đọc code**

```ts
return withUserLock(userId, async (tx) => {                          // ①
  const count = await countOwnedAddresses(userId, tx)
  if (count >= MAX_ADDRESSES) { … }                                  // ②
  const { isDefault: wantsDefault, ...fields } = input
  const isDefault = count === 0 || wantsDefault === true             // ③
  if (isDefault) await revokeDefaultAddress(userId, tx)              // ④
  return insertAddress({ ...fields, userId, isDefault }, tx)
})
```

- ① Khoá tài khoản.
- ② Đã đủ 10 thì từ chối.
- ③ Địa chỉ đầu tiên, hoặc khách chọn làm mặc định.
- ④ Bỏ dấu mặc định ở địa chỉ cũ trước khi thêm cái mới.

**Vì sao cần khoá.** Đây là kiểu luật "**đếm rồi mới ghi**". Không khoá thì hai request cùng đếm được 9, cả hai cùng thêm, thành 11.

**Bảo mật.** Mọi truy vấn lọc theo cả `userId`. Đoán được mã địa chỉ của người khác cũng chỉ nhận `404`.

**Database**

`GET/POST /me/addresses`, `PATCH/DELETE /me/addresses/{id}` · lỗi `ADDRESS_LIMIT_REACHED`, `NOT_FOUND`

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;                   -- [tay]
SELECT count(*) FROM addresses WHERE user_id = $1;                      -- đủ 10 thì từ chối
UPDATE addresses SET is_default = false WHERE user_id = $1 AND is_default;
INSERT INTO addresses (user_id, recipient_name, phone, province, district, ward, street, is_default) VALUES (…);
COMMIT;
-- mọi câu đọc đều kèm user_id: SELECT … FROM addresses WHERE id = $2 AND user_id = $1
```

---

## 4. Đôi cuối cùng

20:10. Kho còn **một đôi** size 42. Minh và Hà đều đã bỏ nó vào giỏ. Đây là chương quan trọng nhất của tài liệu.

### UC-18. Xem, sửa giỏ

| Bản đồ | |
|---|---|
| **Gọi** | `GET /cart`, `PUT/DELETE /cart/items/{skuId}` |
| **Code API** | Module `cart`: `http/cart.controller.ts` → `services/cart.service.ts` → `repositories/cart.repository.ts` |
| **Code web** | `app/routes/checkout/cart-page.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Idempotency](#115-idempotency) |

**Tình huống.** Minh mở giỏ và đổi số lượng.

![Sửa giỏ hàng](so-do/hinh/23-sua-gio.svg)

**Một điều phải nắm trước:** giỏ **không lưu giá** và **không giữ hàng**. Giá được tính lúc đọc giỏ. Thêm vào giỏ chỉ kiểm tồn, không trừ tồn.

**Luồng**

1. Web gửi `PUT /cart/items/{skuId}` kèm số lượng muốn có.
2. Server khoá tài khoản, kiểm món còn bán và còn đủ.
3. Ghi số lượng đó vào giỏ, trả về giỏ mới.

**Đọc code**

```ts
return withUserLock(userId, async (tx) => {
  const sku = await findSkuForCart(skuId, now, tx)                        // ①
  if (sku === null) throw notFound('sản phẩm')
  if (!sku.isActive) { … 'ITEM_UNAVAILABLE' }                             // ②
  if (sku.dropOnly) throw new AppError('DROP_ONLY', …)                    // ③
  if (quantity > sku.stock) { … 'INSUFFICIENT_STOCK' }                    // ④
  const cartId = await upsertCart(userId, tx)                             // ⑤
  const { lines, hasLine } = await findCartLineState(cartId, skuId, tx)
  if (!hasLine && lines >= MAX_CART_LINES) { … 'CART_FULL' }              // ⑥
  await upsertCartLine(cartId, skuId, quantity, tx)                       // ⑦
  return getCart(userId, now, tx)
})
```

- ① Đọc thông tin của size.
- ② Đã ngừng bán thì không cho thêm.
- ③ Đang trong đợt mở bán thì chỉ mua ngay, không qua giỏ.
- ④ Muốn nhiều hơn số còn thì báo còn bao nhiêu.
- ⑤ Chưa có giỏ thì tạo.
- ⑥ Tối đa 20 dòng.
- ⑦ **Đặt** số lượng bằng con số gửi lên.

**Vì sao là "đặt số lượng" chứ không phải "cộng thêm 1".** Gửi lại do mạng chập chờn vẫn ra cùng kết quả.

**Vì sao bỏ giỏ không giữ hàng.** Bỏ giỏ không tốn gì. Nếu bỏ giỏ là giữ hàng, một người có thể làm cả kho "hết hàng" mà chẳng mua gì.

**Database**

`GET /cart`, `PUT/DELETE /cart/items/{skuId}` · lỗi `INSUFFICIENT_STOCK`, `CART_FULL`, `ITEM_UNAVAILABLE`, `DROP_ONLY`

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;
SELECT k.stock, k.is_active, … FROM skus k … WHERE k.id = $2;           -- chỉ ĐỌC tồn
INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO UPDATE …;   -- [Prisma] upsert
SELECT count(*) FROM cart_items WHERE cart_id = $3;                     -- đủ 20 dòng?
INSERT INTO cart_items (cart_id, sku_id, quantity) VALUES ($3, $2, $4)
  ON CONFLICT (cart_id, sku_id) DO UPDATE SET quantity = $4;            -- ĐẶT số, không cộng
COMMIT;
```

### UC-19. Báo giá và dùng mã

| Bản đồ | |
|---|---|
| **Gọi** | `POST /checkout/quote` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/checkout.service.ts`, `services/promo-code.service.ts` → `repositories/promo-code.repository.ts` |
| **Code web** | `features/cart/api/use-quote.ts` |
| **Kỹ thuật** | [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Ở trang thanh toán, Minh chọn giao tiêu chuẩn (miễn phí, giao nhanh là 40.000₫) và gõ `CHAY10`.

**Luồng**

![Báo giá và mã giảm giá](so-do/hinh/25-bao-gia.svg)

1. Mỗi khi Minh đổi cách giao hoặc nhập mã, web gọi `POST /checkout/quote`.
2. Server đọc giỏ, lấy giá **hiện tại**, tính tiền hàng, phí giao, giảm giá.
3. Trả về tổng. **Không ghi gì cả**: không giữ hàng, không trừ lượt mã.

Ví dụ: 2.000.000₫, giảm 10% còn **1.800.000₫**.

**Đọc code**, `modules/order/services/checkout.service.ts`:

```ts
export async function priceCheckout({ userId, input, now }: Checkout, db?: Db) {
  const rows = await findCartLines(userId, now, db)                        // ①
  assertOrderable(rows)                                                    // ②
  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, { fees: SHIPPING_FEES, method: input.shippingMethod })  // ③
  const promoCode = input.promoCode ?? null
  const percent =
    promoCode === null ? 0 : await getPromoPercent({ code: promoCode, userId, now }, db)    // ④
  const payable = discountedTotals(totals, percent)                        // ⑤
  …
}
```

- ① Đọc các món trong giỏ kèm giá hiện tại.
- ② Giỏ rỗng, hay có món ngừng bán, thì dừng.
- ③ Tính tiền hàng và phí giao.
- ④ Kiểm mã còn dùng được, lấy phần trăm.
- ⑤ Trừ giảm giá.

**Điều đáng nhớ nhất: báo giá và đặt hàng gọi chung hàm này.** Nhờ vậy số khách nhìn thấy và số ghi vào đơn không thể được tính theo hai cách khác nhau.

**Chống dò mã.** Ai đó có thể thử hàng nghìn mã để tìm mã giảm giá. Mỗi khách chỉ được 30 lần tra trong 15 phút:

```ts
const { totals, promoCode } = await withPromoLookup(
  { userId, code: input.promoCode ?? undefined, now },
  () => priceCheckout(checkout),
)
```

`withPromoLookup` đếm một lượt **trước** khi tra, để người dò gửi song song không lọt, rồi trả lại lượt đó. Chỉ khi chính mã bị từ chối (`PROMO_CODE_INVALID`) lượt mới bị giữ: giỏ hết hàng hay đổi giá không phải là dò mã.

**Database**

`POST /checkout/quote` · chỉ đọc · lỗi `CART_EMPTY`, `PROMO_CODE_INVALID`

```sql
SELECT … FROM cart_items ci JOIN carts ca ON ca.id = ci.cart_id
  JOIN skus k ON k.id = ci.sku_id JOIN colorways c ON c.id = k.colorway_id
  JOIN products p ON p.id = c.product_id WHERE ca.user_id = $1;         -- [Prisma] giá lấy từ đây
SELECT percent, max_uses, used_count, per_user_limit, expires_at, is_active
  FROM promo_codes WHERE code = $2;
SELECT count(*) FROM orders WHERE user_id = $1 AND promo_code = $2 AND status <> 'CANCELLED';
```

### UC-20. Đặt hàng

| Bản đồ | |
|---|---|
| **Gọi** | `POST /orders` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/order-placement.service.ts`, `services/place-once.service.ts`, `services/order-lines.service.ts` → `repositories/order.repository.ts` |
| **Code web** | `app/routes/checkout/checkout-page.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Idempotency](#115-idempotency) · [Outbox](#116-outbox) |

**Tình huống.** Minh và Hà bấm **Đặt hàng** gần như cùng lúc, cho cùng đôi giày cuối.

#### Bước 1. Hiểu bằng chuyện thường

Hình dung cửa hàng thật có một anh thủ kho và một cuốn sổ đơn. Minh đưa giỏ ra quầy, anh làm lần lượt:

1. "Phiếu này em đưa anh lần nào chưa?" Nếu rồi thì trả lại đơn cũ.
2. Xem giỏ, tự tính lại tiền theo bảng giá hôm nay.
3. Kiểm địa chỉ giao đúng là của Minh.
4. Vào kho lấy đôi giày để riêng cho Minh.
5. Ghi đơn vào sổ.
6. Ghim mảnh giấy "lát nữa gửi email cho Minh".
7. Dọn giỏ.

Kèm một luật: **hỏng ở bước nào thì làm như chưa từng có gì**. Giày về lại kệ, không có đơn, giỏ còn nguyên.

![Đặt hàng: mọi việc trong một transaction](so-do/hinh/26-dat-hang.svg)

Code làm đúng bảy việc đó.

#### Bước 2. Trình duyệt gửi gì

```http
POST /api/v1/orders
Idempotency-Key: 6f1c…

{ "addressId": "…", "paymentMethod": "ONLINE", "shippingMethod": "STANDARD",
  "promoCode": "CHAY10",
  "expectedTotal": 1800000,
  "expectedLines": [ { "skuId": "…", "quantity": 1, "unitPrice": 2000000 } ] }
```

- `Idempotency-Key` là **số phiếu**: web sinh một mã cho một lần đặt. Bấm lại hay mạng gửi lại vẫn là mã đó.
- `expectedTotal`, `expectedLines` **không dùng để tính tiền**. Đó là lời khách nói "tôi đồng ý với đúng những thứ này". Server tự tính lại, lệch thì từ chối.

#### Bước 3. Một cú bấm, một đơn

`modules/order/services/place-once.service.ts`:

```ts
const { id, replayed } = await retryOnDuplicate(() =>                          // ①
  withUserLock(request.userId, async (tx) => {                                 // ②
    const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
    if (existing === null) return { id: await create(tx), replayed: false }    // ③
    if (existing.requestHash !== requestHash) {                                // ④
      throw new AppError('IDEMPOTENCY_KEY_REUSED', …)
    }
    return { id: existing.id, replayed: true }                                 // ⑤
  }),
)
```

- ② Khoá tài khoản: hai tab của Minh phải chạy lần lượt.
- ③ Số phiếu chưa thấy bao giờ: tạo đơn (`create` chính là Bước 4).
- ④ Cùng số phiếu nhưng nội dung khác (`requestHash` là "dấu vân tay" của nội dung): lỗi phía gửi.
- ⑤ Đơn đã có: trả lại đúng đơn đó, HTTP `200` thay vì `201`.
- ① Nếu ràng buộc `UNIQUE (user_id, idempotency_key)` vẫn chặn, chạy lại từ đầu, tối đa 3 lần. Phải chạy lại **từ ngoài** vì lỗi trùng làm hỏng cả transaction.

**Vì sao tra số phiếu trước mọi kiểm tra.** Sau lần đặt đầu, giỏ đã rỗng. Nếu kiểm giỏ trước thì lần gửi lại báo "giỏ trống" thay vì trả đơn.

#### Bước 4. Bảy việc trong một transaction

`modules/order/services/order-placement.service.ts`:

```ts
const { lines, totals, promoCode, percent } = await priceCheckout(request, tx)  // ① tính lại tiền
const address = await findOwnedAddress(userId, input.addressId, tx)             // ② địa chỉ của chính mình
if (address === null) throw notFound('địa chỉ')
if (input.paymentMethod === 'COD') await assertCodAllowed(userId, tx)           // ③

assertExpectedTotal(input.expectedTotal, totals.total)                          // ④
if (!isSameCart(input.expectedLines, lines)) { … 'VERSION_CONFLICT' }

await takeStock(lines, tx)                                                      // ⑤ lấy hàng
if (promoCode !== null) {
  await claimPromoCode({ code: promoCode, userId, percent, now: request.now }, tx)  // ⑥ giữ lượt mã
}
const id = await saveOrder({ … }, request.now, tx)                              // ⑦ ghi đơn
await deleteOrderedLines(userId, lines.map((line) => line.skuId), tx)           // ⑧ dọn giỏ
```

- ① Cùng hàm với báo giá ở [UC-19](#uc-19-báo-giá-và-dùng-mã).
- ③ Đơn trả khi nhận hàng không tự huỷ, nên mỗi khách tối đa 5 đơn COD đang chờ. Không thì một tài khoản hút cạn kho.
- ④ Giá hay giỏ đã khác thứ Minh nhìn thấy thì dừng, để Minh xem lại.

Chú ý thứ tự: **kiểm hết rồi mới lấy hàng**. Vì tất cả nằm trong một transaction, không bao giờ có chuyện "đã trừ kho mà chưa có đơn".

#### Bước 5. Chỗ khó: hai người, một đôi

Nhiều người viết thế này ở lần đầu, và **sai**:

```ts
const sku = await findSku(id)            // Minh đọc: còn 1. Hà đọc: còn 1
if (sku.stock >= qty) {                  // cả hai đều qua
  await updateStock(id, sku.stock - qty) // bán hai đôi
}
```

Lỗi nằm ở **khe hở** giữa lúc đọc và lúc ghi. Stride đưa điều kiện vào ngay trong câu ghi:

```ts
const updated = await db.$executeRaw`
  UPDATE skus
  SET stock = stock - ${quantity}, reserved = reserved + ${quantity},
    version = version + 1, updated_at = now()
  WHERE id = ${skuId}::uuid AND stock >= ${quantity}
`
return updated === 1
```

Đọc là: "nếu còn đủ thì chuyển từ *bán được* sang *đang giữ*". Kết quả `1` là lấy được, `0` là hết.

| Bước | Minh | Hà | `stock` |
|---|---|---|---|
| 1 | Chạy `UPDATE`, database khoá dòng này | | 1 → 0 |
| 2 | | Chạy `UPDATE`, **phải đợi** | 0 |
| 3 | `COMMIT`, nhả khoá | | 0 |
| 4 | | Được chạy, database kiểm lại `0 >= 1`: sai, sửa 0 dòng | 0 |
| 5 | Có đơn | Nhận `OUT_OF_STOCK` | 0 |

**Đã khoá tài khoản rồi sao Hà còn phải đợi ở đây?** Khoá tài khoản chỉ chặn **cùng một người**. Minh và Hà là hai người, họ gặp nhau ở **dòng của đôi giày**.

#### Bước 6. Đơn nhiều món: coi chừng kẹt nhau

Đơn của Minh gồm giày rồi áo, đơn của Hà gồm áo rồi giày:

```mermaid
flowchart LR
    M[Đơn Minh<br/>đang giữ giày] -->|chờ áo| H[Đơn Hà<br/>đang giữ áo]
    H -->|chờ giày| M
```

Không ai nhả, cả hai đứng im tới khi database huỷ bớt một đơn (deadlock). Cách chữa: **ai cũng lấy hàng theo cùng một thứ tự**. `takeStock` luôn trừ theo mã size tăng dần, nên Hà phải đợi ngay ở món đầu tiên, tay chưa cầm gì, không tạo được vòng tròn. Thứ tự khoá chung của cả hệ thống: **đơn → SKU → mã giảm giá**.

Thiếu nhiều món thì báo đủ các món thiếu cùng lúc, và những món đã trừ được hoàn lại nhờ rollback.

#### Bước 7. Mã giảm giá và ghi đơn

Lượt mã cũng dùng mẹo "điều kiện nằm trong câu ghi":

```sql
UPDATE promo_codes SET used_count = used_count + 1, updated_at = now()
WHERE code = $1 AND used_count < max_uses
  AND is_active AND expires_at > $2 AND percent = $3
```

Ghi đơn (`saveOrder`):

```ts
const { id } = await insertOrder({ ...order, code: orderCode(now, randomBytes(6)) }, tx)  // ①
await markStockChanges({ reason: 'ORDER_PLACED', orderId: id }, tx)                       // ②
await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)           // ③
if (order.paymentMethod === 'ONLINE')
  await insertPayment({ orderId: id, amount: order.total }, tx)                           // ④
```

- ① Đơn **chụp lại** tên, màu, size, giá, địa chỉ. Sửa sản phẩm hay sổ địa chỉ về sau không đổi đơn cũ. Mã đơn dạng `STR-YYMMDD-XXXXXX` ngẫu nhiên, không đoán được đơn kế tiếp.
- ② Ghi chú cho sổ kho.
- ③ Mảnh giấy "gửi email sau". **Không gửi email ngay trong lúc đặt** ([UC-25](#uc-25-gửi-email) giải thích).
- ④ Đơn online thì mở luôn một giao dịch chờ trả.

**Mã vừa hết đúng lúc đó thì sao?** Câu `UPDATE` sửa 0 dòng. Code đọc lại mã để nói đúng lý do: hết lượt, hết hạn, hay phần trăm vừa bị đổi (`PRICE_CHANGED`). Dù lý do nào, cả đơn được rollback, kể cả phần kho đã trừ.

**Việc nằm ngoài transaction.** Hàm `placeOrder` bọc bên ngoài còn làm hai việc:

```ts
const replay = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey)   // ①
const code = replay === null ? (request.input.promoCode ?? undefined) : undefined
return withPromoLookup({ userId: request.userId, code, now: request.now }, () =>         // ②
  placeOnce(request, requestHash(request.input), (tx) => createOrder(tx, request)),
)
```

- ① Gửi lại một đơn đã tạo thì không tính là lần tra mã mới. Đây chỉ là câu đọc sơ bộ; lần tra quyết định vẫn nằm dưới khoá ở Bước 3.
- ② Đếm lượt tra mã **trước** transaction, để người dò mã bị chặn mà chưa tốn kết nối nào lâu. Xong thì trả lại lượt, trừ khi chính mã bị từ chối.

Chi tiết đơn để trả cho khách được đọc **sau** `COMMIT`, nên khoá không bị giữ thêm trong lúc đọc.

#### Kết quả

Minh có đơn `STR-…`, trạng thái `PENDING`, tổng 1.800.000₫. Hà thấy "Size 42 chỉ còn 0".

**Khi trục trặc**

| Chuyện gì | Khách nhận | Đơn, kho, giỏ |
|---|---|---|
| Hết hàng | `OUT_OF_STOCK`, kể đủ các món thiếu | Nguyên như trước |
| Giá, phí hay phần trăm mã vừa đổi | `PRICE_CHANGED`, xem lại tổng | Nguyên như trước |
| Tab khác vừa sửa giỏ | `VERSION_CONFLICT` | Nguyên như trước |
| Đã có 5 đơn COD chờ xác nhận | `ORDER_PENDING_LIMIT` | Nguyên như trước |
| Mạng rớt sau khi đơn đã ghi, web gửi lại | Đơn cũ, HTTP `200` | Không có đơn thứ hai |
| Chờ khoá quá 10 giây | `503` kèm `Retry-After`, gửi lại cùng số phiếu là an toàn | Nguyên như trước |

| Lớp bảo vệ | Chống chuyện gì |
|---|---|
| Idempotency-Key | Bấm hai lần thành hai đơn |
| Khoá tài khoản | Cùng một khách chạy chồng lên nhau |
| Transaction | Hỏng giữa chừng |
| UPDATE có điều kiện | Hai khách mua cùng một đôi |
| Trừ kho theo thứ tự mã size | Hai đơn kẹt nhau |
| `expectedTotal`, `expectedLines` | Giá hay giỏ đổi mà khách không biết |

**Database**

`POST /orders` (header `Idempotency-Key`) · lỗi `OUT_OF_STOCK`, `PRICE_CHANGED`, `VERSION_CONFLICT`, `IDEMPOTENCY_KEY_REUSED`, `ORDER_PENDING_LIMIT`

Toàn bộ một lần đặt, theo đúng thứ tự:

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;                   -- [tay] 1. xếp hàng theo khách
SELECT id, request_hash FROM orders
  WHERE user_id = $1 AND idempotency_key = $2;                          -- 2. đã đặt chưa?
SELECT … FROM cart_items … WHERE …;                                     -- 3. giỏ và giá
SELECT * FROM addresses WHERE id = $3 AND user_id = $1;                 -- 4. địa chỉ của chính mình
SELECT count(*) FROM orders
  WHERE user_id = $1 AND payment_method = 'COD' AND status = 'PENDING'; -- 5. chỉ khi COD

UPDATE skus                                                             -- [tay] 6. mỗi size một câu,
SET stock = stock - $4, reserved = reserved + $4,                       --    theo sku_id tăng dần
    version = version + 1, updated_at = now()
WHERE id = $5 AND stock >= $4;                                          --    0 dòng → OUT_OF_STOCK

UPDATE promo_codes SET used_count = used_count + 1, updated_at = now()  -- [tay] 7. giữ lượt mã
WHERE code = $6 AND used_count < max_uses
  AND is_active AND expires_at > $7 AND percent = $8;

INSERT INTO orders (code, user_id, status, payment_method, subtotal, discount, shipping_fee, total,
                    ship_recipient_name, …, idempotency_key, request_hash) VALUES (…);  -- 8
INSERT INTO order_items (order_id, sku_id, product_name, size, unit_price, quantity, line_total) VALUES (…);
INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id)
  VALUES ($9, NULL, 'PENDING', $1);
SELECT set_config('stride.stock_change', '{"reason":"ORDER_PLACED","orderId":…}', true);
INSERT INTO outbox_events (type, order_id, payload) VALUES ('ORDER_PLACED', $9, '{}');
INSERT INTO payments (order_id, amount) VALUES ($9, $10);               -- chỉ khi ONLINE
DELETE FROM cart_items WHERE … sku_id IN (…);                           -- 9. dọn giỏ
COMMIT;                                                                 -- trigger ghi sổ kho ở đây
```

Lỗi ở bất kỳ bước nào thì `ROLLBACK`: kho, mã, đơn, giỏ đều nguyên như trước.

---

## 5. Trả tiền

20:16. Đơn của Minh đã có, đôi giày được giữ cho Minh trong 15 phút. Giờ phải trả tiền, ở một nơi Stride không điều khiển được: trang của VNPay.

### UC-21. Thanh toán qua VNPay

| Bản đồ | |
|---|---|
| **Gọi** | `GET /payments/vnpay/ipn` |
| **Code API** | Module `order`: `http/payment.controller.ts` → `services/payment.service.ts` → `repositories/payment.repository.ts`; phần nói chuyện với VNPay ở module `payment` |
| **Code web** | `features/orders/components/online-payment.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Idempotency](#115-idempotency) · [Máy trạng thái](#118-máy-trạng-thái) · [Băm, mã hoá, ký](#1117-băm-mã-hoá-ký) · [Giao diện hệ thống ngoài](#1118-giao-diện-cho-hệ-thống-ngoài) |

**Tình huống.** Minh được chuyển sang VNPay, nhập thẻ, rồi quay về trang đơn.

#### Ba đường tin, và đường nào đáng tin

Hình dung Minh ra bưu điện nộp tiền cho cửa hàng.

| Đường | Giống như | Ai gọi ai | Có đổi trạng thái đơn không |
|---|---|---|---|
| **Trang quay về** | Minh quay lại nói "em nộp rồi" | Trình duyệt | **Không**. Ai cũng sửa URL được |
| **IPN** | Bưu điện gửi giấy báo có đóng dấu | VNPay gọi thẳng API | Có, nếu chữ ký đúng |
| **querydr** | Cửa hàng gọi điện hỏi bưu điện | Worker hỏi VNPay ([UC-24](#uc-24-đối-soát-khi-ipn-không-tới)) | Có, nếu câu trả lời có chữ ký đúng |

"Con dấu" là **chữ ký**: VNPay và Stride cùng giữ một khoá bí mật, sửa một ký tự trong tin là chữ ký không còn khớp.

**Luồng**

![Thanh toán VNPay, kể cả khi IPN mất](so-do/hinh/27-vnpay.svg)

Sau khi trả, VNPay đưa khách về trang đơn. Việc ghi "đã trả" chỉ dựa vào IPN hoặc đối soát, không dựa vào lần quay về này.

**Đọc code: link thanh toán.** Không cần gọi VNPay để "tạo giao dịch". Link chỉ là một URL được ký:

```ts
return `${merchant.paymentUrl}?${query}&vnp_SecureHash=${vnpaySign(query, merchant.hashSecret)}`
```

`query` chứa số tiền, mã giao dịch, hạn trả. Khách sửa số tiền thì chữ ký không khớp. Hạn trả tính từ lúc **đặt đơn** cộng 15 phút, nên mở lại link không kéo dài được thời gian giữ hàng.

**Đọc code: nhận IPN.** Trước khi tin, kiểm theo thứ tự:

| Kiểm | Sai thì trả `RspCode` |
|---|---|
| Chữ ký (so bằng `timingSafeEqual`) | `97` |
| Mã giao dịch đúng dạng | `01` |
| Đủ mã kết quả | `99` |
| Giao dịch có trong database | `01` |
| Số tiền khớp với giao dịch | `04` |
| Giao dịch chưa được ghi kết quả | `02`, nghĩa là "tôi biết rồi" |

Ba dòng đầu chỉ đọc nội dung tin, chưa chạm database. Ba dòng sau nằm trong `settle`, dưới khoá. Lỗi bất ngờ phía Stride ở bất kỳ bước nào cũng trả `99`, để VNPay gọi lại sau.

Code của ba dòng đầu, `modules/payment/infra/vnpay-gateway.ts`:

```ts
if (!vnpaySignatureValid(params, VNPAY_MERCHANT.hashSecret)) return answer('97', null)   // ①
const paymentId = paymentIdFromTxnRef(params['vnp_TxnRef'] ?? '')
if (paymentId === null) return answer('01', null)
const result = vnpayIpnResult(params)
if (result === null) return answer('99', paymentId)                                      // ②
return answer(IPN_CODE[await settle(paymentId, result)], paymentId)                      // ③
```

- ① Chữ ký kiểm **trước tiên**. Chưa qua cửa này thì không đọc, không tin bất cứ gì khác.
- ② Chữ ký đúng mà thiếu mã kết quả thì vẫn không phải IPN: link thanh toán của chính Stride cũng được ký bằng khoá này.
- ③ `settle` là hàm nghiệp vụ được truyền vào. Module `payment` lo tiếng nói của VNPay, module `order` lo đơn hàng.

**Kiểm chữ ký là làm gì?** Lấy mọi tham số trừ chữ ký, xếp theo tên, tự ký lại bằng khoá bí mật, rồi so:

```ts
const { vnp_SecureHash: received = '', vnp_SecureHashType: _type, ...signed } = params
return signatureMatches(vnpayQuery(signed), received, hashSecret)

// signatureMatches
return actual.length === expected.length && timingSafeEqual(actual, expected)
```

So bằng `===` thì máy dừng ngay ở ký tự sai đầu tiên. Đo thời gian đủ nhiều lần là đoán được từng ký tự đúng. `timingSafeEqual` luôn so hết, nên thời gian không nói lên điều gì.

Endpoint luôn trả HTTP 200 kèm `RspCode`, vì VNPay chỉ đọc nội dung.

**Đọc code: ghi nhận tiền**, `modules/order/services/payment.service.ts`. IPN và đối soát đều đi qua hàm này:

```ts
await lockOrderById(lockedOrderId, tx)                                   // ① khoá đơn
const payment = await lockPaymentForSettlement(paymentId, tx)            // ② khoá giao dịch
if (payment === null) return 'unknown_payment'
if (result.amount !== payment.amount) return 'amount_mismatch'           // ③
const recorded = await recordOutcome(tx, payment, { outcome, transactionNo, now })  // ④
return recorded ? 'recorded' : 'already_settled'
```

- ①② Hai tin tới cùng lúc thì tin sau phải đợi.
- ③ Số tiền không khớp thì không ghi gì.
- ④ `recordOutcome` là **nơi duy nhất** ghi kết quả. Nó hỏi bảng trạng thái xem có được chuyển không; lần đầu tiên đơn sang "đã trả" mới gửi email. VNPay báo "đã trừ tiền nhưng nghi gian lận" thì không coi là thất bại, chỉ đánh dấu để người kiểm tra.

**Vì sao trạng thái chỉ đi một chiều.** Giấy báo có thể tới hai lần, tới trễ, hoặc tới sai thứ tự.

```ts
const TRANSITIONS = {
  PENDING: { SUCCEEDED: 'SUCCEEDED', FAILED: 'FAILED', SUSPECT: 'PENDING', EXPIRE: 'EXPIRED' },
  EXPIRED: { SUCCEEDED: 'SUCCEEDED', SUSPECT: 'EXPIRED' },   // tiền về trễ vẫn nhận
  SUCCEEDED: {},
  FAILED: {},
}
```

Việc gì không có trong bảng thì bị bỏ qua.

![Trạng thái một lần trả tiền](so-do/hinh/28-trang-thai-giao-dich.svg)

**Khi trục trặc**

| Chuyện gì | Kết quả |
|---|---|
| Hai IPN giống nhau cùng lúc | Lần sau đợi, thấy đã ghi, trả `02`. Không có email thứ hai |
| Tin "thất bại" tới sau tin "thành công" | Bị bỏ qua, đơn vẫn là đã trả |
| Tiền về sau khi đơn đã huỷ | Vẫn ghi đã trả, để nhân viên thấy mà hoàn |
| Số tiền lệch | Không ghi gì |
| VNPay nghi gian lận | Đơn được giữ, hiện ở tab **Chờ kiểm giao dịch**. Nhân viên kiểm ở trang VNPay rồi ghi "đã thu" hay "không thu" |

**Đổi cổng thanh toán.** Phần nghiệp vụ chỉ biết một giao diện chung `PaymentGateway` (lấy link, tra cứu). Mọi chữ `vnp_` nằm trong module `payment`. Đổi cổng là viết thêm một bản cài đặt, test thì truyền cổng giả vào.

**Database**

`GET /payments/vnpay/ipn` · bảng `orders`, `payments`, `outbox_events` · trả `RspCode`

```sql
BEGIN;
SELECT order_id FROM payments WHERE id = $1;                            -- [Prisma] giao dịch này của đơn nào
SELECT id FROM orders WHERE id = $2 FOR NO KEY UPDATE;                  -- [tay] LUÔN khoá đơn trước
SELECT id, order_id, amount, status FROM payments
  WHERE id = $1 FOR NO KEY UPDATE;                                      -- [tay] rồi tới giao dịch
UPDATE payments SET status = 'SUCCEEDED', gateway_transaction_no = $3 WHERE id = $1;
UPDATE payments SET status = 'EXPIRED' WHERE order_id = $2 AND status = 'PENDING';
UPDATE orders SET payment_status = 'PAID', version = version + 1
  WHERE id = $2 AND payment_status = 'UNPAID';                          -- 1 dòng mới gửi email
INSERT INTO outbox_events (type, order_id, payload) VALUES ('PAYMENT_SUCCEEDED', $2, '{}');
COMMIT;
```

### UC-22. Thanh toán lại

| Bản đồ | |
|---|---|
| **Gọi** | `POST /orders/{code}/payments` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/payment-retry.service.ts` → `repositories/payment.repository.ts` |
| **Code web** | `features/orders/components/online-payment.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Hà đặt một đôi khác, gõ sai OTP, rồi bấm **Thanh toán lại**.

**Luồng**

![Thanh toán lại](so-do/hinh/29-thanh-toan-lai.svg)

1. Web gọi `POST /orders/{code}/payments`.
2. Server khoá đơn, kiểm đơn còn được trả không.
3. Cho giao dịch cũ hết hạn, mở giao dịch mới, trả link mới.

**Đọc code**

```ts
await guardAttempt('retryPayment', request.userId, request.now)                 // ①
return runInTransaction(async (tx) => {
  const found = await findOwnedOrderPaymentState(request.userId, request.code, tx)  // ②
  if (found === null) throw notFound('đơn hàng')
  const order = await lockOrderPaymentState(found.id, tx)                       // ③
  if (!canRetryPayment(order, request.now, PAYMENT_TTL_MS)) { … 'PAYMENT_NOT_ALLOWED' }  // ④
  if (await hasSuspectPayment(order.id, tx)) { … 'PAYMENT_NOT_ALLOWED' }        // ⑤
  await closePendingPayments(order.id, tx)                                      // ⑥
  await insertPayment({ orderId: order.id, amount: order.total }, tx)
  return withPaymentUrl(order.id, request, tx)
})
```

- ① Tối đa 5 lần trong 15 phút.
- ② Chỉ tìm đơn của chính mình.
- ③ Khoá đơn rồi mới xét, vì IPN hay việc huỷ quá hạn có thể vừa đổi nó.
- ④ Đơn online, chưa trả, còn chờ xác nhận, còn hạn.
- ⑤ Lần trước đang bị nghi ngờ thì không cho trả thêm.
- ⑥ Mỗi đơn chỉ có một giao dịch đang chờ.

**Chỗ còn hở.** Hà vẫn có thể trả ở tab cũ sau khi đã mở giao dịch mới, thành hai lần thu. Trang quản trị liệt kê các đơn "bị thu hai lần" để hoàn.

**Database**

`POST /orders/{code}/payments` · lỗi `PAYMENT_NOT_ALLOWED`, `TOO_MANY_REQUESTS`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;                  -- [tay]
SELECT count(*) FROM payments WHERE order_id = $1 AND suspect_at IS NOT NULL …;  -- đang bị nghi thì dừng
UPDATE payments SET status = 'EXPIRED' WHERE order_id = $1 AND status = 'PENDING';
INSERT INTO payments (order_id, amount) VALUES ($1, $2);                -- index một phần bảo đảm chỉ 1 PENDING
COMMIT;
```

### UC-23. Tự huỷ đơn quá hạn

| Bản đồ | |
|---|---|
| **Gọi** | Việc nền, mỗi phút |
| **Code API** | Module `order`: `jobs/payment.job.ts` → `services/payment-expiry.service.ts` → `services/order-transition.service.ts` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Máy trạng thái](#118-máy-trạng-thái) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Hà bỏ đi, không trả nữa. Đôi giày không thể bị giữ mãi.

**Luồng**

1. Mỗi phút, worker tìm các đơn online chưa trả đã quá 15 phút.
2. Hỏi VNPay lần cuối: khách có thể vừa trả mà IPN chưa tới. Đã trả thì ghi nhận và giữ đơn.
3. Chưa trả thì khoá đơn, xét lại, huỷ.
4. Huỷ đi qua đúng con đường của khách tự huỷ: trả kho, ghi lịch sử, gửi email.

**Đọc code**

```ts
const overdue = await findOverdueOnlineOrders(ago(PAYMENT_TTL_MS), BATCH_SIZE)    // ①
await forEachIsolated(overdue, async (order) => {                               // ②
  if (!(await readyToCancel(order, now, gateway))) return                       // ③
  if (await runInTransaction((tx) => expireOrder(tx, order.id, now))) expired++ // ④
})
```

- ① Lấy các đơn quá hạn, tối đa 500 mỗi lượt.
- ② Một đơn lỗi không làm dừng các đơn còn lại.
- ③ Hỏi VNPay, **ngoài** transaction. Không gọi được thì giữ đơn thêm `PAYMENT_LOOKUP_GRACE` rồi mới huỷ.
- ④ Mỗi đơn một transaction. Bên trong khoá đơn rồi **xét lại**: nếu tiền vừa được ghi thì thấy đã trả và bỏ qua; bị nghi thì giữ lại.

VNPay không cho hỏi lại một giao dịch trong 5 phút. Vì vậy đối soát ([UC-24](#uc-24-đối-soát-khi-ipn-không-tới)) không hỏi trong 5 phút cuối trước hạn, để dành lượt cho việc này.

**Database**

Việc nền, mỗi phút. Đơn đang bị nghi gian lận **không** bị tự huỷ, vì tiền có thể đã bị trừ.

```sql
SELECT o.id FROM orders o                                               -- [Prisma]
WHERE o.payment_method = 'ONLINE' AND o.payment_status = 'UNPAID' AND o.status = 'PENDING'
  AND o.created_at < now() - interval '15 minutes'
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND (giao dịch còn nghi ngờ))
ORDER BY o.created_at, o.id LIMIT 500;
-- sau đó mỗi đơn một transaction: khoá đơn rồi chạy đúng các câu huỷ ở UC-30
```

### UC-24. Đối soát: khi IPN không tới

| Bản đồ | |
|---|---|
| **Gọi** | Việc nền, mỗi phút |
| **Code API** | Module `order`: `jobs/payment.job.ts` → `services/payment-reconciliation.service.ts` → `services/payment.service.ts` |
| **Kỹ thuật** | [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Hạn chờ, ngắt mạch, dự phòng](#119-hạn-chờ-ngắt-mạch-đối-soát) · [Giao diện hệ thống ngoài](#1118-giao-diện-cho-hệ-thống-ngoài) |

**Tình huống.** Minh đã trả tiền nhưng IPN bị mất trên đường. Stride phải tự hỏi.

**Đối soát** là chủ động hỏi lại cổng thanh toán để so với sổ của mình.

**Luồng**

Là khung dưới của sơ đồ ở [UC-21](#uc-21-thanh-toán-qua-vnpay).

1. Mỗi phút, worker tìm giao dịch `PENDING` quá 5 phút, và giao dịch `EXPIRED` trong 24 giờ (hỏi thưa dần).
2. Hỏi VNPay từng giao dịch.
3. Có kết quả thì đi vào đúng hàm ghi nhận ở [UC-21](#uc-21-thanh-toán-qua-vnpay).

**Đọc code**

```ts
await forEachIsolated(due, async (payment) => {
  const check = await checkPayment(payment, now, gateway)
  …đếm vào báo cáo
})
```

`checkPayment` dùng chung với việc huỷ đơn quá hạn, `services/payment-check.service.ts`:

```ts
if (!gateway.isAvailable(now)) return 'circuit_open'                               // ①
if (!(await claimPaymentCheck({ id: payment.id, at: now, notSince }))) return 'busy'  // ②
const answer = await gateway.lookup({ … })                                         // ③
if (answer.kind !== 'result') return WITHOUT_RESULT[answer.kind]                   // ④
const outcome = await settlePayment(payment.id, answer.result, now)                // ⑤
```

- ① Cầu dao đang sập thì thôi không gọi.
- ② Giành việc, để hai worker không hỏi trùng một giao dịch.
- ③ Hỏi VNPay.
- ④ Chưa trả, hỏi quá sớm, không gọi được, sai cấu hình: mỗi loại một tên, không đoán.
- ⑤ Có kết quả: đi vào **đúng hàm** mà IPN dùng. Một luật, một chỗ.

**Ngắt mạch, giống cầu dao điện.** VNPay đang chết, mỗi lần hỏi phải đợi 10 giây mới biết là hỏng.

| Một lượt 50 giao dịch | Không ngắt mạch | Có ngắt mạch |
|---|---|---|
| Thời gian, tệ nhất | 50 × 10 giây, hơn 8 phút | 5 × 10 = 50 giây rồi dừng |
| Với VNPay | Bị dội request lúc đang yếu | Được nghỉ 5 phút |

```mermaid
stateDiagram-v2
    Đóng --> Mở: hỏng 5 lần liên tiếp
    Mở --> Thử: hết 5 phút
    Thử --> Đóng: gọi được
    Thử --> Mở: vẫn hỏng
```

"Đóng" là mạch đang nối, gọi bình thường. "Mở" là cầu dao đã sập.

**Đọc code: cầu dao.** Chỉ có hai hàm thuần, `modules/payment/models/circuit-breaker.ts`:

```ts
export function isCircuitOpen({ openedAt }: Circuit, now: Date): boolean {
  return openedAt !== null && now.getTime() - openedAt.getTime() < CIRCUIT_COOLDOWN_MS    // ①
}

export function afterCall({ failures }: Circuit, succeeded: boolean, now: Date): Circuit {
  if (succeeded) return CLOSED_CIRCUIT                                                    // ②
  const next = failures + 1
  return { failures: next, openedAt: next >= FAILURES_TO_OPEN ? now : null }              // ③
}
```

- ① Đang trong 5 phút nghỉ thì mạch còn mở.
- ② Gọi được một lần là quên hết lỗi cũ.
- ③ Hỏng tới lần thứ 5 thì mở.

Trạng thái "Thử" trong hình không có dòng code riêng: hết 5 phút, `isCircuitOpen` trả `false`, lần gọi kế tiếp chính là lần thử. Hỏng nữa thì `failures` đã là 6, mở lại ngay.

Cầu dao nằm trong adapter VNPay (`infra/vnpay-gateway.ts`), nên nơi gọi không phải tự nhớ ghi lại hỏng hay được. Chỉ lỗi mạng mới tính là hỏng.

Lời gọi VNPay nằm **ngoài** transaction. Giữ transaction trong lúc chờ mạng 10 giây là giữ một kết nối database suốt 10 giây.

**Giao dịch hết hạn được hỏi thưa dần:** trong 30 phút đầu hỏi mỗi 5 phút, tới 2 giờ thì mỗi 15 phút, tới 24 giờ thì mỗi giờ, rồi thôi.

**So sổ cuối ngày.** Mỗi ngày worker so trọn ngày hôm trước với VNPay: trạng thái, số tiền, khoản đã hoàn. Lệch thì báo động và hiện ở `/admin/doi-soat`, **không tự sửa tiền**: tới bước này mà còn lệch nghĩa là IPN và đối soát mỗi phút đều đã sót, phải có người xem. Code: `services/daily-reconciliation.service.ts`, luật so sánh ở `models/daily-reconciliation.ts`.

> **Giới hạn hiện tại:** máy chủ thật chưa kết nối được tới sandbox của VNPay, nên trên trang thật chỉ có IPN. Mất IPN thì đơn bị huỷ dù khách đã trả, phải xử lý tay.

**Database**

Việc nền, mỗi phút.

```sql
SELECT … FROM payments                                                  -- [Prisma] ai cần hỏi
WHERE created_at < now() - interval '5 minutes'
  AND (status = 'PENDING' OR (status = 'EXPIRED' AND …đến lượt hỏi lại…))
ORDER BY last_checked_at NULLS FIRST LIMIT 50;

UPDATE payments SET last_checked_at = $1                                -- giành việc
WHERE id = $2 AND (last_checked_at IS NULL OR last_checked_at <= $3);   -- 1 dòng = của mình
```

### UC-25. Gửi email

| Bản đồ | |
|---|---|
| **Gọi** | Việc nền: relay mỗi giây, worker chạy liên tục |
| **Code API** | Module `notification`: `jobs/outbox.job.ts` → `services/outbox.service.ts` → `queues/notification.queue.ts` → `jobs/notification.job.ts` → `services/notification.service.ts` → `infra/mailer.ts` |
| **Kỹ thuật** | [Idempotency](#115-idempotency) · [Outbox](#116-outbox) · [Hàng đợi, thử lại, DLQ](#117-hàng-đợi-bullmq-thử-lại-và-hàng-lỗi) · [Giao diện hệ thống ngoài](#1118-giao-diện-cho-hệ-thống-ngoài) |

**Tình huống.** Đặt đơn xong, Minh phải nhận được email.

**Vấn đề.** Phải ghi đơn vào database **và** gửi thư qua máy chủ thư. Hai nơi khác nhau, không có nút nào làm cả hai cùng lúc.

| Cách làm | Chết giữa chừng thì | Máy chủ thư chậm thì |
|---|---|---|
| Ghi đơn rồi gửi thư ngay | Có đơn, mất thư | Khách nhìn vòng quay chờ |
| Gửi thư rồi ghi đơn | Có thư, không có đơn | Khách vẫn phải chờ |
| **Outbox** | Đơn và phiếu nhắc cùng có, hoặc cùng không | Khách không phải chờ |

Giống quán ăn: phục vụ không đứng trong bếp đợi món. Họ **ghim phiếu** lên bảng cùng lúc ghi hoá đơn, bếp lấy phiếu làm dần.

**Luồng**

![Gửi email bằng outbox](so-do/hinh/30-outbox.svg)

**Đọc code: chuyển phiếu sang hàng đợi**

```ts
return runInTransaction(async (tx) => {
  const events = await lockPendingOutboxEvents(BATCH_SIZE, tx)   // ① lấy tối đa 100 phiếu, khoá lại
  if (events.length === 0) return 0
  await publish(events as NotificationEvent[])                   // ② đẩy vào hàng đợi
  const ids = events.map((event) => event.id)
  await updateOutboxDispatchedAt(ids, now, tx)                   // ③ đánh dấu đã chuyển
  return events.length
})
```

- ① Dùng `SKIP LOCKED`: dòng worker khác đang giữ thì bỏ qua, hai worker lấy phần khác nhau mà không chờ nhau.
- ② Mã việc trong hàng đợi là mã của phiếu.
- ③ Nếu chết giữa ② và ③, lần sau đẩy lại với **cùng mã việc**, hàng đợi nhận ra và bỏ qua.

Redis chết thì phiếu nằm lại trong database, khách đặt hàng không hề bị ảnh hưởng.

**Đọc code: đưa việc vào hàng đợi**, `modules/notification/queues/notification.queue.ts`

```ts
await notificationQueue().addBulk(
  events.map((event) => ({
    name: event.type,
    data: event,
    opts: { jobId: event.id, ...(event.type === 'STOCK_ALERT_DUE' && { priority: 1 }) },   // ①
  })),
)
```

- ① `jobId` là mã phiếu, để đẩy lại không thành hai việc. Thư báo hàng về được xếp **sau** mọi thư khác: đợt hàng về có thể tạo hàng trăm thư, không được để ai đó chờ thư đặt lại mật khẩu vì chúng.

**Đọc code: lấy việc ra làm**

```ts
const sendInOrder = ({ data }: { data: NotificationEvent }) =>
  data.orderId === null ? handle(data) : oneByOne(data.orderId, () => handle(data))        // ①
const worker = new Worker<NotificationEvent>(NOTIFICATION_QUEUE, sendInOrder, {
  connection,
  concurrency: CONCURRENCY,                                                                // ②
  limiter: { max: MAX_PER_SECOND, duration: 1000 },                                        // ③
  settings: {
    backoffStrategy: (attemptsMade) =>
      retryBaseMs * 2 ** (attemptsMade - 1) * (0.75 + Math.random() / 2),                  // ④
  },
})
```

- ① Thư của cùng một đơn gửi nối nhau, khác đơn thì song song.
- ② 5 thư cùng lúc.
- ③ Tối đa 8 thư mỗi giây, dưới hạn mức của nhà cung cấp.
- ④ Lần 1 hỏng thì chờ khoảng 30 giây, rồi 1 phút, 2 phút, 4 phút… Phần ngẫu nhiên làm các thư không dồn về cùng lúc khi máy chủ thư sống lại.

**Hết 11 lần thì sao?** Việc nằm lại ở nhóm `failed` của BullMQ trong 30 ngày. Nơi đó gọi là **hàng lỗi** (dead-letter queue): không tự gửi nữa, nhưng không mất. Bộ đếm `emailsDeadLettered` tăng, cảnh báo kêu, người vào xem nguyên nhân rồi đẩy lại.

**Một phiếu đi hết đời nó:**

| Lúc | Chuyện gì | Nếu chết ở đây |
|---|---|---|
| 0 giây | Phiếu ghi cùng đơn | Cùng mất với đơn, không ai bị báo sai |
| ~1 giây | relay đẩy sang BullMQ | Phiếu còn trong database, giây sau đẩy lại |
| ~1 giây | relay đánh dấu `dispatched_at` | Đẩy lại, trùng `jobId`, bị bỏ qua |
| ~2 giây | worker gửi qua SMTP | BullMQ giao lại việc cho lần chạy sau |
| sau đó | BullMQ ghi "xong" | Có thể gửi lần hai, cùng `Message-ID` |

**Thư tới trễ thì phải nói chuyện của bây giờ.** Máy chủ thư hỏng qua đêm, thư "Đã nhận đơn" của Minh tới lúc đơn đã bị huỷ. Nếu thư vẫn giục "hãy trả tiền qua VNPay" là sai. Vì vậy worker đọc lại đơn lúc gửi, và chỉ giục khi đơn online còn chờ trả:

```ts
const payable = order.paymentMethod === 'ONLINE' && order.status === 'PENDING' && !paid
```

**Cách hàng đợi gửi thư**

| Cài đặt | Giá trị | Vì sao |
|---|---|---|
| Số lần thử | 11, mỗi lần chờ gấp đôi, bắt đầu 30 giây | Máy chủ thư hỏng qua đêm vẫn gửi được |
| Lệch ngẫu nhiên | ±25% | Thư không dồn lại cùng một lúc |
| Chạy song song | 5, trần 8 thư mỗi giây | Nhanh mà không vượt hạn mức |
| Thư của cùng một đơn | Gửi lần lượt | "Đã giao" không tới trước "Đã xác nhận" |
| Hết lượt thử | Giữ lại ở trạng thái lỗi | Đẩy lại bằng tay được |

Thư được gửi **ít nhất một lần**, không phải đúng một lần: máy chủ đã nhận mà câu trả lời bị mất thì có thể gửi lại. `Message-ID` lấy theo mã phiếu để trình đọc thư nhận ra là một.

**Database**

Worker · bảng `outbox_events`

```sql
BEGIN;
SELECT id, type, order_id, payload FROM outbox_events                   -- [tay]
WHERE dispatched_at IS NULL
ORDER BY created_at, id
LIMIT 100
FOR NO KEY UPDATE SKIP LOCKED;          -- dòng người khác đang giữ thì bỏ qua, không đợi
-- đẩy sang BullMQ (Redis)
UPDATE outbox_events SET dispatched_at = now() WHERE id IN (…);
COMMIT;

CREATE INDEX outbox_events_pending_idx ON outbox_events (created_at) WHERE dispatched_at IS NULL;
```

Index một phần chỉ chứa việc **chưa làm**, nên bảng có triệu dòng đã xong thì câu này vẫn nhanh.

---

## 6. Giao hàng và những lúc không suôn sẻ

Thứ Tư. Đơn của Minh đã trả tiền, đang chờ Tuấn xử lý.

### Máy trạng thái đơn hàng

Một đơn chỉ đi được theo các mũi tên sau:

![Máy trạng thái đơn hàng](so-do/hinh/32-trang-thai-don.svg)

Cả sơ đồ này là một hằng số trong `order-status.ts`. Cặp nào không có thì không chuyển được. Server trả sẵn các trạng thái chuyển tới được, web chỉ việc vẽ nút.

**Một con đường đổi trạng thái duy nhất.** Khách huỷ, nhân viên chuyển, việc tự huỷ quá hạn, tất cả đều gọi `applyTransition`:

```ts
await updateOrderStatus(change, tx)                    // ① đổi trạng thái
await insertStatusHistory(change, tx)                  // ② ghi lịch sử
await releaseHeldStock(transition, tx)                 // ③ thôi giữ hàng nếu đã rời kho hoặc huỷ
if (to === 'CANCELLED') {
  if (transition.restock !== false) await returnStock(transition, tx)          // ④ trả về kho
  if (order.promoCode !== null) await releasePromoCodeUse(order.promoCode, tx) // ⑤ trả lượt mã
  await expirePendingPayments(order.id, tx)                                    // ⑥ đóng giao dịch đang chờ
}
const payload = { from: order.status, to, reason: transition.reason }
await insertOutboxEvent({ type: 'ORDER_STATUS_CHANGED', orderId: order.id, payload }, tx)  // ⑦ phiếu gửi email
```

Vì chỉ có một chỗ, thêm một luật mới chỉ sửa ở đây và không luồng nào bị quên.

**Theo dõi một đôi giày bằng hai con số.** Bắt đầu với một đôi trong kho:

![Một đôi giày qua hai con số](so-do/hinh/33-ton-kho.svg)

| Sự kiện | `stock` (bán được) | `reserved` (chờ giao) | Trên kệ |
|---|---|---|---|
| Tuấn nhập kho | 1 | 0 | 1 |
| Minh đặt hàng | 0 | 1 | 1 |
| Tuấn xác nhận | 0 | 1 | 1 |
| Giao cho vận chuyển | 0 | 0 | 0 |
| Đã giao | 0 | 0 | 0 |
| *Hoặc* huỷ khi còn trong kho | 1 | 0 | 1 |
| *Hoặc* giao thất bại, hàng về lành | 1 | 0 | 1 |
| *Hoặc* giao thất bại, hàng mất hay hỏng | 0 | 0 | 0 |

Cột "Trên kệ" luôn bằng tổng hai cột kia, và phải khớp với số Tuấn đếm bằng tay. Lệch là có chỗ quên ghi. Mỗi use case dưới đây ứng với một dòng của bảng.

### UC-26. Xem đơn của mình

| Bản đồ | |
|---|---|
| **Gọi** | `GET /orders`, `GET /orders/{code}` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/order.service.ts` → `repositories/order-read.repository.ts` |
| **Code web** | `app/routes/account/order-detail-page.tsx` |
| **Kỹ thuật** | [Index](#1114-index) · [Phân trang](#1115-phân-trang-offset-và-keyset) |

**Tình huống.** Minh mở "Đơn của tôi", bấm vào đơn hôm qua.

![Đơn cũ đọc từ bản chụp](so-do/hinh/31-xem-don.svg)

**Luồng.** Danh sách mới nhất trước. Trang chi tiết kèm lịch sử trạng thái.

**Đọc code**

```ts
const row = await findOwnedOrderDetail(userId, code)   // ① tìm theo mã đơn VÀ chủ đơn
if (row === null) throw notFound('đơn hàng')           // ②
return toOrderDetail(row, PAYMENT_TTL_MS)
```

- ① Truy vấn luôn kèm `user_id`.
- ② Đơn của người khác trả `404` chứ không phải `403`, để không lộ rằng đơn đó tồn tại.

**Vì sao đơn vẫn đúng khi sản phẩm đã đổi.** Đơn đọc từ **bản chụp**: `order_items` lưu tên, size, giá, ảnh tại lúc đặt, và địa chỉ cũng được chép vào đơn. Phúc đổi giá hay ẩn sản phẩm sau đó thì đơn của Minh vẫn hiện đúng như lúc mua.

**Database**

`GET /orders`, `GET /orders/{code}` · lỗi `NOT_FOUND`

```sql
SELECT count(*) FROM orders WHERE user_id = $1;                         -- [Prisma]
SELECT … FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3;
SELECT … FROM orders WHERE code = $4 AND user_id = $1;                  -- đơn người khác → 0 dòng → 404
SELECT from_status, to_status, reason, created_at FROM order_status_history
  WHERE order_id = $5 ORDER BY created_at;
```

### UC-27. Tìm và xác nhận đơn

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/orders`, `POST /admin/orders/{code}/transitions` |
| **Code API** | Module `order`: `http/order-admin.controller.ts` → `services/order-admin.service.ts`, `services/order-admin-transition.service.ts` → `repositories/order-admin.repository.ts` |
| **Code web** | `app/routes/admin/admin-orders-page.tsx` |
| **Kỹ thuật** | [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) · [Máy trạng thái](#118-máy-trạng-thái) · [Phân trang](#1115-phân-trang-offset-và-keyset) |

**Tình huống.** Tuấn lọc các đơn đang chờ, tìm theo mã, email hay tên khách (không cần dấu), bấm **Xác nhận**.

![Mỗi bước xử lý đơn đổi những gì](so-do/hinh/34-xu-ly-don.svg)

**Luồng**

1. Trang đơn gửi trạng thái muốn chuyển, kèm `version` Tuấn đang thấy.
2. Server khoá đơn, so version.
3. Kiểm mũi tên có hợp lệ không.
4. Chuyển trạng thái qua `applyTransition`.

**Đọc code**

```ts
const order = await lockSeenOrder(code, input.version, tx)               // ①
if (!canTransition(order.status, input.to, 'STAFF')) { … 'INVALID_TRANSITION' }  // ②
if (input.to === 'CONFIRMED' && awaitsPayment(order)) {                  // ③
  throw new AppError('ORDER_NOT_PAID', …)
}
```

- ① Khoá đơn rồi so version.
- ② Theo sơ đồ trên, nhân viên có được chuyển như vậy không?
- ③ Đơn online chưa trả tiền thì chưa được xác nhận.

**Khoá và version khác nhau thế nào.** Đây là hai câu hỏi khác nhau nên cần cả hai.

| | Lo chuyện gì |
|---|---|
| Khoá | Hai transaction đang chạy **cùng một lúc** |
| Version | Người bấm quyết định dựa trên **màn hình cũ**, có thể từ 10 phút trước |

**Khi trục trặc**

| Chuyện gì | Tuấn thấy |
|---|---|
| Khách vừa huỷ đơn trong lúc Tuấn đang xem | `VERSION_CONFLICT`: tải lại rồi quyết định |
| Hai nhân viên cùng bấm Xác nhận | Một người được, người kia nhận `VERSION_CONFLICT`. Lịch sử chỉ có một dòng |
| Đơn online chưa trả | `ORDER_NOT_PAID` |
| Huỷ đơn đã xác nhận mà không ghi lý do | Báo lỗi ở ô lý do |

**Database**

`GET /admin/orders`, `POST /admin/orders/{code}/transitions` · lỗi `VERSION_CONFLICT`, `INVALID_TRANSITION`, `ORDER_NOT_PAID`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;                  -- [tay]
SELECT status, version, payment_method, payment_status FROM orders WHERE id = $1;  -- so version
UPDATE orders SET status = 'CONFIRMED', version = version + 1 WHERE id = $1;
INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id)
  VALUES ($1, 'PENDING', 'CONFIRMED', $2);
INSERT INTO outbox_events (type, order_id, payload) VALUES ('ORDER_STATUS_CHANGED', $1, …);
COMMIT;
```

### UC-28. Giao cho vận chuyển, sửa mã vận đơn

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/orders/{code}/transitions`, `PATCH /admin/orders/{code}/tracking` |
| **Code API** | Module `order`: `http/order-admin.controller.ts` → `services/order-admin-transition.service.ts` → `services/order-transition.service.ts` |
| **Code web** | `features/admin/components/order-actions.tsx` |
| **Kỹ thuật** | [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) · [Máy trạng thái](#118-máy-trạng-thái) |

**Tình huống.** Tuấn đóng gói xong, giao cho đơn vị vận chuyển.

**Luồng**

1. Tuấn chọn hãng, nhập mã vận đơn.
2. Đơn sang `SHIPPING`, đôi giày **rời kho**.
3. Minh có link tra cứu ở trang đơn và trong email.

**Đọc code**

```ts
if (input.to === 'SHIPPING' && input.trackingCode === undefined) {
  throw fieldError('trackingCode', 'Nhập mã vận đơn')       // không có mã thì không cho giao
}
```

Mọi lần đổi trạng thái, do ai làm, đều đi qua **một hàm** `applyTransition` trong `modules/order/services/order-transition.service.ts`:

```ts
await updateOrderStatus(change, tx)                              // ① đổi trạng thái, tăng version
await insertStatusHistory(change, tx)                            // ② ghi lịch sử
await releaseHeldStock(transition, tx)                           // ③ thôi giữ hàng
if (to === 'CANCELLED') { … }                                    // ④ trả kho, trả lượt mã, huỷ giao dịch chờ
await insertOutboxEvent({ type: 'ORDER_STATUS_CHANGED', orderId: order.id, payload }, tx)   // ⑤ email
```

Bước ③ là phần của use case này:

```ts
const held = order.status === 'PENDING' || order.status === 'CONFIRMED'
if (!held || (to !== 'SHIPPING' && to !== 'CANCELLED')) return
for (const item of order.items.toSorted(bySkuId)) {
  await releaseReservedStock(item.skuId, item.quantity, tx)
}
```

Đọc là: đơn đang giữ hàng, và bước này làm nó thôi giữ (xuất kho hoặc huỷ), thì trừ `reserved`.

**Vì sao gom vào một hàm?** Khách huỷ, nhân viên huỷ, máy tự huỷ đều phải trả kho, ghi lịch sử, gửi thư. Viết ba nơi thì sớm muộn cũng có một nơi quên một việc.

**Con số kho thay đổi thế nào.** `reserved` giảm 1 (không còn giữ, vì đã đi). `stock` không đổi, vì đã trừ từ lúc đặt.

**Gõ nhầm mã vận đơn** thì sửa được khi đơn còn đang giao. Trạng thái không đổi nên phải ghi nhật ký riêng (`order.tracking`). Lưu lại y như cũ thì không tăng `version`, để người khác không bị báo xung đột vô cớ.

**Database**

`POST …/transitions` (`to: SHIPPING`), `PATCH /admin/orders/{code}/tracking`

```sql
UPDATE orders SET status = 'SHIPPING', tracking_code = $2, carrier = $3,
  version = version + 1 WHERE id = $1;
UPDATE skus SET reserved = reserved - $4, updated_at = now() WHERE id = $5;   -- [tay] rời kho
-- không tăng version của sku: số "bán được" không đổi

-- sửa mã gõ nhầm:
UPDATE orders SET tracking_code = $2, carrier = $3, version = version + 1 WHERE id = $1;
INSERT INTO audit_logs (…, action) VALUES (…, 'order.tracking');
```

### UC-29. Giao thành công

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/orders/{code}/transitions` |
| **Code API** | Module `order`: `http/order-admin.controller.ts` → `services/order-admin-transition.service.ts` → `services/order-transition.service.ts` |
| **Code web** | `features/admin/components/order-actions.tsx` |
| **Kỹ thuật** | [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) · [Máy trạng thái](#118-máy-trạng-thái) |

**Tình huống.** Shipper giao xong, Tuấn bấm **Đã giao**.

**Luồng.** `SHIPPING → DELIVERED`. Đơn được đánh dấu đã trả tiền (đơn COD thu tiền lúc này) và ghi thời điểm giao.

**Đọc code**

```ts
const change = { …, paid: to === 'DELIVERED' }   // ① giao được tức là đã thu tiền
await updateOrderStatus(change, tx)
await insertStatusHistory(change, tx)            // ② trigger ghi orders.delivered_at từ dòng này
```

**Từ lúc này** Minh được đánh giá sản phẩm, được yêu cầu trả hàng trong 30 ngày, và đơn được tính vào doanh thu.

**Vì sao có riêng cột `delivered_at`** khi lịch sử đã có giờ giao? Trang tổng quan cộng tiền theo ngày giao. Không có cột này thì phải nối sang bảng lịch sử rồi mới lọc được theo ngày. Dùng trigger ghi để không đường nào đổi trạng thái mà quên ghi.

**Database**

`POST …/transitions` (`to: DELIVERED`)

```sql
UPDATE orders SET status = 'DELIVERED', payment_status = 'PAID', version = version + 1 WHERE id = $1;
INSERT INTO order_status_history (order_id, from_status, to_status, …) VALUES ($1, 'SHIPPING', 'DELIVERED', …);
-- trigger:  UPDATE orders SET delivered_at = NEW.created_at WHERE id = NEW.order_id;
```

### UC-30. Khách tự huỷ đơn

| Bản đồ | |
|---|---|
| **Gọi** | `POST /orders/{code}/cancellation` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/order-cancellation.service.ts` → `services/order-transition.service.ts` |
| **Code web** | `features/orders/components/cancel-order.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Máy trạng thái](#118-máy-trạng-thái) |

**Tình huống.** Hà đổi ý, bấm **Huỷ đơn**.

**Luồng.** Chỉ huỷ được khi đơn còn `PENDING`. Huỷ xong: hàng về kho, lượt mã được trả lại, có email báo.

**Đọc code**

```ts
const order = await lockOrder({ code: request.code, userId: request.userId }, tx)    // ① khoá đơn của chính mình
if (order === null) throw notFound('đơn hàng')
if (!canTransition(order.status, 'CANCELLED', 'CUSTOMER')) throw notCancellable(order)  // ②
```

**Cảnh đua.** Hà bấm Huỷ đúng lúc Tuấn bấm Xác nhận. Cả hai cần khoá cùng một dòng đơn. Ai tới trước thì làm trước, người kia đọc được trạng thái mới và bị từ chối. Hàng chỉ được trả về kho một lần.

**Database**

`POST /orders/{code}/cancellation` · lỗi `INVALID_TRANSITION`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;                  -- [tay]
SELECT status FROM orders WHERE id = $1;                                -- còn PENDING?
UPDATE orders SET status = 'CANCELLED', cancelled_at = now(), cancel_reason = $2,
  version = version + 1 WHERE id = $1;
INSERT INTO order_status_history (…) VALUES (…, 'PENDING', 'CANCELLED', …);
UPDATE skus SET reserved = reserved - $3 WHERE id = $4;                 -- thôi giữ
UPDATE skus SET stock = stock + $3, version = version + 1 WHERE id = $4;  -- [tay] bán lại được
UPDATE promo_codes SET used_count = used_count - 1 WHERE code = $5 AND used_count > 0;
UPDATE payments SET status = 'EXPIRED' WHERE order_id = $1 AND status = 'PENDING';
INSERT INTO outbox_events (…) VALUES ('ORDER_STATUS_CHANGED', …);
COMMIT;
```

### UC-31. Nhân viên huỷ, giao thất bại

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/orders/{code}/transitions` |
| **Code API** | Module `order`: `http/order-admin.controller.ts` → `services/order-admin-transition.service.ts` → `services/order-transition.service.ts` |
| **Code web** | `features/admin/components/order-actions.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Bi quan và lạc quan](#113-khoá-bi-quan-và-khoá-lạc-quan) · [Máy trạng thái](#118-máy-trạng-thái) |

**Tình huống.** Đơn của Hà đang giao thì thất bại: gọi không được, hàng quay đầu, hoặc thất lạc.

**Luật**

- Huỷ đơn đã xác nhận phải ghi lý do.
- Đơn **đang giao** mà huỷ thì Tuấn được chọn có nhập lại kho hay không, vì hàng có thể đã mất hay hỏng.
- Hàng còn trong kho thì luôn cộng lại, không cho chọn.

**Đọc code**

```ts
const restock = order.status !== 'SHIPPING' || input.restock !== false          // ①
…
if (input.to === 'CANCELLED' && !restock) {                                     // ②
  const log = { actorId, targetId: order.id, targetLabel: code, after: { restock } }
  await recordAudit({ ...log, action: 'order.write_off' }, tx)
}
```

- ① Chỉ đơn đang giao mới được phép không nhập lại.
- ② Hàng ra khỏi sổ mà không bán được phải tra lại được ai đã quyết.

**Database**

Cùng các câu ở UC-30. Khác ba chỗ: đơn đã sang `SHIPPING` thì `reserved` đã trừ từ lúc xuất kho nên không trừ nữa; chọn không nhập lại thì **bỏ** câu cộng `stock`; và thêm:

```sql
INSERT INTO audit_logs (actor_id, action, target_id, target_label, after)
  VALUES ($1, 'order.write_off', $2, $3, '{"restock": false}');
```

### UC-32. Ghi nhận hoàn tiền

| Bản đồ | |
|---|---|
| **Gọi** | `POST /admin/orders/{code}/payments/{paymentId}/refund` |
| **Code API** | Module `order`: `http/order-admin.controller.ts` → `services/refund.service.ts` → `repositories/refund.repository.ts` |
| **Code web** | `features/admin/components/refund-list.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Outbox](#116-outbox) |

**Tình huống.** Đơn đã trả tiền mà bị huỷ, cửa hàng nợ khách.

![Ghi nhận hoàn tiền](so-do/hinh/35-hoan-tien.svg)

**Luồng.** Stride **không gọi API hoàn tiền**. Lan hoàn tay ở trang quản trị của VNPay, rồi bấm **ghi nhận** ở Stride.

**Đọc code**

```ts
const order = await lockOrder({ code }, tx)                              // ①
…
const charges = await findCharges(order.id, tx)                          // ②
const charge = charges.find(({ id }) => id === paymentId)
if (charge === undefined) throw notFound('giao dịch đã thu')
if (!refundableIds(order.status, charges).has(paymentId))                // ③
  throw new AppError('REFUND_NOT_ALLOWED')
```

- ① Khoá đơn.
- ② Xem đã thu những khoản nào.
- ③ Khoản này có đang chờ hoàn không?

Mọi lần hoàn, dù do huỷ đơn hay trả hàng, đều đi qua một hàm:

```ts
export async function writeRefund(refund: NewRefund, tx: Db): Promise<void> {
  const { total, charged, refunded } = await findRefundBalance(refund.orderId, tx)
  if (refunded + refund.amount > (charged || total)) throw new AppError('REFUND_NOT_ALLOWED')
  await insertRefund(refund, tx)
}
```

**Tổng hoàn không bao giờ vượt số đã thu.** Đơn COD không có giao dịch thì "đã thu" là tổng đơn.

**Vì sao phải khoá đơn trước.** Lan và một quản trị khác cùng bấm hoàn một giao dịch. Không khoá thì cả hai đọc "đã hoàn 0 đồng" và ghi hai lần. Có khoá thì người sau đợi, đọc thấy đã hoàn, bị từ chối.

**Database**

`POST /admin/orders/{code}/payments/{paymentId}/refund` · lỗi `REFUND_NOT_ALLOWED`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;                  -- [tay]
SELECT * FROM payments WHERE order_id = $1 AND status = 'SUCCEEDED';    -- đã thu những khoản nào
SELECT sum(amount) FROM refunds WHERE order_id = $1;                    -- đã hoàn bao nhiêu
INSERT INTO refunds (order_id, payment_id, amount, created_by) VALUES ($1, $2, $3, $4);
UPDATE payments SET refunded_at = now(), refunded_by = $4 WHERE id = $2;
INSERT INTO outbox_events (…) VALUES ('PAYMENT_REFUNDED', …);
INSERT INTO audit_logs (…) VALUES (…, 'order.refund', …);
COMMIT;

-- đơn bị thu hai lần (để hoàn bớt)
SELECT order_id FROM payments WHERE status = 'SUCCEEDED' AND refunded_at IS NULL
GROUP BY order_id HAVING count(*) > 1;
```

---

## 7. Sau khi nhận hàng

### UC-33. Yêu thích

| Bản đồ | |
|---|---|
| **Gọi** | `GET /me/favorites`, `PUT/DELETE /me/favorites/{slug}` |
| **Code API** | Module `favorite`: `http/favorite.controller.ts` → `services/favorite.service.ts` → `repositories/favorite.repository.ts` |
| **Code web** | `features/favorites/components/favorite-button.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Idempotency](#115-idempotency) |

**Tình huống.** Minh bấm hình trái tim trên một đôi giày.

![Yêu thích](so-do/hinh/36-yeu-thich.svg)

**Luật.** Tối đa 100 món. Thêm món đã có thì không làm gì. Sản phẩm ngừng bán bị ẩn khỏi danh sách nhưng không bị xoá, bán lại thì hiện.

**Đọc code**

```ts
return withUserLock(userId, async (tx) => {
  const productId = await findVisibleProductId(slug, tx)
  if (productId === null) throw notFound('sản phẩm')
  if (await hasFavorite(userId, productId, tx)) return                        // ① có rồi thì thôi
  if ((await countFavorites(userId, tx)) >= MAX_FAVORITES) { … 'FAVORITES_FULL' }  // ② đếm
  await insertFavorite(userId, productId, tx)                                 // ③ rồi ghi
})
```

②③ lại là kiểu "đếm rồi mới ghi", nên cần `withUserLock` như ở [UC-17](#uc-17-sổ-địa-chỉ).

**Database**

`GET /me/favorites`, `PUT/DELETE /me/favorites/{slug}` · lỗi `FAVORITES_FULL`

```sql
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;
SELECT count(*) FROM favorites WHERE user_id = $1;                      -- đủ 100?
INSERT INTO favorites (user_id, product_id) VALUES ($1, $2);
COMMIT;

-- [tay] danh sách: mỗi sản phẩm lấy đúng một phối màu đầu tiên bằng JOIN LATERAL
SELECT … FROM favorites f
JOIN products p ON p.id = f.product_id
JOIN LATERAL (SELECT * FROM colorways c1 WHERE c1.product_id = p.id AND c1.is_active
              ORDER BY c1.position, c1.style_code LIMIT 1) c ON true
WHERE f.user_id = $1 AND p.is_active
ORDER BY f.created_at DESC, f.product_id LIMIT $2 OFFSET $3;
```

### UC-34. Báo khi có hàng

| Bản đồ | |
|---|---|
| **Gọi** | `POST /me/stock-alerts` |
| **Code API** | Module `favorite`: `http/stock-alert.controller.ts` → `services/stock-alert.service.ts` → `repositories/stock-alert.repository.ts`; việc nền ở `jobs/stock-alert.job.ts` |
| **Code web** | `features/favorites/components/stock-alert.tsx`, tải riêng qua `lazy-stock-alert.tsx` |
| **Kỹ thuật** | [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Outbox](#116-outbox) |

**Tình huống.** Size 42 đã hết. Hà bấm "Báo khi có hàng".

![Báo khi có hàng lại](so-do/hinh/37-bao-co-hang.svg)

**Luồng**

1. Hà đăng ký trên đúng size đó.
2. Mỗi phút, worker quét các đăng ký mà size đã có hàng.
3. Gửi một email, đánh dấu đã báo.

**Đọc code: đăng ký**

```ts
if (sku.stock !== 0) {
  throw new AppError('SIZE_IN_STOCK', {
    detail: 'Size này vừa có hàng lại, bạn mua được ngay.',
  })
}
```

Size đang có hàng thì không cần đăng ký.

**Đọc code: xếp thư**

```ts
return runInTransaction(async (tx) => {
  if (!(await claimStockAlert(alert, now, tx))) return false        // ① đánh dấu; đã đánh dấu thì thôi
  const event: MailEvent = { type: 'STOCK_ALERT_DUE', payload: alert }
  await insertOutboxEvent(event, tx)                                // ② ghi phiếu gửi thư
  return true
})
```

① và ② cùng một transaction, nên mỗi đăng ký đúng một thư.

**Vì sao quét định kỳ.** Hàng có thể về do nhập kho, huỷ đơn, hay trả hàng. Gắn việc báo tin vào từng chỗ đó thì sớm muộn sẽ sót một chỗ. Quét thì trễ tối đa một phút, đổi lại không bao giờ quên.

**Database**

`POST /me/stock-alerts` · lỗi `SIZE_IN_STOCK`, `STOCK_ALERTS_FULL`

```sql
SELECT stock FROM skus WHERE id = $2;                                   -- còn hàng thì SIZE_IN_STOCK
BEGIN;
SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE;
SELECT count(*) FROM stock_alerts
  WHERE user_id = $1 AND sent_at IS NULL AND sku_id <> $2;              -- tối đa 100
INSERT INTO stock_alerts (user_id, sku_id) VALUES ($1, $2)
  ON CONFLICT (user_id, sku_id) DO UPDATE SET sent_at = NULL;           -- [Prisma] upsert
COMMIT;

-- worker: size nào đã có hàng lại
SELECT a.user_id, a.sku_id FROM stock_alerts a JOIN skus k ON k.id = a.sku_id …
WHERE a.sent_at IS NULL AND k.stock > 0 …                               -- [Prisma]
ORDER BY a.created_at LIMIT 50;

BEGIN;
UPDATE stock_alerts SET sent_at = now()
  WHERE user_id = $1 AND sku_id = $2 AND sent_at IS NULL;               -- 1 dòng mới được xếp thư
INSERT INTO outbox_events (type, payload) VALUES ('STOCK_ALERT_DUE', …);
COMMIT;
```

### UC-35. Viết đánh giá

| Bản đồ | |
|---|---|
| **Gọi** | `GET/PUT/DELETE /products/{slug}/reviews/me`, `GET /products/{slug}/reviews` |
| **Code API** | Module `review`: `http/review.controller.ts` → `services/review.service.ts` → `repositories/review.repository.ts` |
| **Code web** | `features/reviews/components/my-review.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Idempotency](#115-idempotency) |

**Tình huống.** Minh đã nhận giày, chấm 5 sao.

![Viết đánh giá](so-do/hinh/38-viet-danh-gia.svg)

**Luật.** Chỉ người **đã được giao** sản phẩm mới viết được. Mỗi người một đánh giá cho một sản phẩm, viết lại thì sửa bài cũ.

**Luồng**

1. Mở trang sản phẩm, web hỏi `GET …/reviews/me`: Minh có được viết không, và bài cũ nếu có để điền sẵn.
2. Minh chấm sao, viết nhận xét, gửi `PUT …/reviews/me`.
3. Server khoá tài khoản, kiểm Minh đã nhận hàng, thêm hoặc sửa bài.
4. Cộng phần chênh lệch vào điểm của sản phẩm, cùng transaction.

**Đọc code**

```ts
return withUserLock(userId, async (tx) => {
  const productId = await visibleProductId(slug, tx)
  if (!(await hasDeliveredPurchase(userId, productId, tx))) {          // ① đã nhận hàng chưa
    throw new AppError('REVIEW_NOT_ALLOWED', { … })
  }
  const before = await lockOwnReview(productId, userId, tx)            // ② bài cũ của mình, nếu có
  const after =
    before === null
      ? await insertReview({ productId, userId, ...input }, tx)        // ③ chưa có thì thêm
      : await updateReviewById(before.id, input, tx)                   //    có rồi thì sửa
  await updateProductRating(productId, ratingChange(before, after), tx)  // ④
  …
})
```

Lần đầu viết thì chưa có dòng đánh giá nào để khoá ở ②. Vì vậy phải khoá dòng **khách** trước: bấm gửi hai lần thì lần sau đợi, rồi thấy bài đã có và đi vào nhánh sửa.

④ Sản phẩm lưu sẵn **tổng số sao** và **số bài**. Code chỉ cộng trừ **phần chênh lệch**. Ví dụ Minh sửa từ 3 sao thành 5 sao: tổng cộng thêm 2, số bài không đổi. Nhờ vậy trang danh sách không phải tính lại từ hàng nghìn đánh giá.

**Database**

`GET/PUT/DELETE /products/{slug}/reviews/me`, `GET /products/{slug}/reviews` · lỗi `REVIEW_NOT_ALLOWED`

```sql
SELECT EXISTS (                                                          -- [tay] đã nhận hàng chưa
  SELECT 1 FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  JOIN skus k ON k.id = oi.sku_id
  JOIN colorways c ON c.id = k.colorway_id
  WHERE o.user_id = $1 AND o.status = 'DELIVERED' AND c.product_id = $2);

SELECT id, rating, is_hidden FROM reviews
  WHERE product_id = $2 AND user_id = $1 FOR NO KEY UPDATE;              -- [tay]
INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (…);   -- hoặc UPDATE
UPDATE products SET rating_count = rating_count + $3, rating_sum = rating_sum + $4
  WHERE id = $2;                                                         -- [tay] cộng phần CHÊNH

SELECT rating, count(*) FROM reviews WHERE product_id = $2 AND NOT is_hidden GROUP BY rating;
```

### UC-36. Ẩn đánh giá

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/reviews`, `PATCH /admin/reviews/{id}` |
| **Code API** | Module `review`: `http/review-admin.controller.ts` → `services/review-admin.service.ts` → `repositories/review-admin.repository.ts` |
| **Code web** | `app/routes/admin/admin-reviews-page.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) |

**Tình huống.** Phúc ẩn một đánh giá vi phạm.

![Ẩn một đánh giá thì điểm đổi thế nào](so-do/hinh/39-an-danh-gia.svg)

**Đọc code**

```ts
const before = await lockReviewById(id, tx)                          // ①
if (before === null) throw notFound('đánh giá')
const after = await updateReviewHidden(id, isHidden, tx)             // ②
await updateProductRating(before.productId, ratingChange(before, { ...before, isHidden }), tx)  // ③
if (before.isHidden !== isHidden) {                                  // ④
  …
  await recordAudit({ ...log, ...change, action: 'review.visibility' }, tx)
}
```

- ① Khoá bài. Khách đang sửa đúng bài này thì một bên đợi.
- ② Đặt trạng thái ẩn hay hiện.
- ③ Điểm sản phẩm chỉ tính bài đang hiện. Ẩn một bài 1 sao nghĩa là chênh lệch −1 bài, −1 sao.
- ④ Thật sự đổi thì mới ghi nhật ký.

Ví dụ: sản phẩm có 4 bài, tổng 14 sao (trung bình 3,5). Ẩn bài 1 sao thì còn 3 bài, tổng 13 (4,3).

**Hai chi tiết**

- Bấm ẩn hai lần không trừ điểm hai lần, vì lần sau phần chênh lệch bằng 0.
- Khách sửa bài bị ẩn thì bài vẫn ẩn, còn xoá thì bị từ chối. Nếu xoá được thì viết lại là bài hiện trở lại.

**Database**

`GET /admin/reviews`, `PATCH /admin/reviews/{id}`

```sql
BEGIN;
SELECT product_id, rating, is_hidden FROM reviews WHERE id = $1 FOR NO KEY UPDATE;   -- [tay]
UPDATE reviews SET is_hidden = true WHERE id = $1;
UPDATE products SET rating_count = rating_count - 1, rating_sum = rating_sum - $2 WHERE id = $3;
INSERT INTO audit_logs (…) VALUES (…, 'review.visibility', …);
COMMIT;
```

### UC-37. Yêu cầu đổi trả

| Bản đồ | |
|---|---|
| **Gọi** | `GET/POST /orders/{code}/returns` |
| **Code API** | Module `order`: `http/return.controller.ts` → `services/return.service.ts` → `models/return.ts`, `repositories/return.repository.ts` |
| **Code web** | `features/orders/components/return-form.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Minh thấy giày chật, gửi yêu cầu trả trong vòng 30 ngày kể từ lúc giao.

![Khách xin trả hàng](so-do/hinh/40-yeu-cau-tra.svg)

**Luồng**

1. Chọn món và số lượng trả, ghi lý do. Đơn COD thì nhập thêm tài khoản ngân hàng.
2. Server khoá đơn, tính còn được trả bao nhiêu.
3. Tính tiền hoàn, lưu yêu cầu, gửi email.

**Đọc code**

```ts
await lockOrderById(id, tx)                                          // ① khoá đơn
const order = await ownOrder(userId, code, tx)                       // ② đọc lại sau khi khoá
const { returnable } = toOrderReturns(order, now)                    // ③ còn trả được những gì
…
if (input.items.some((line) => line.quantity > (left.get(line.skuId) ?? 0))) {
  throw fieldError('items', 'Số lượng vượt quá số còn đổi trả được') // ④
}
const amount = refundAmount(order, input.items)                      // ⑤
```

- ③ Số còn trả được bằng số đã mua trừ số nằm trong các yêu cầu chưa bị từ chối.
- ①② Khoá rồi đọc lại, nên hai yêu cầu cùng lúc không trả quá số đã mua.

Hàm tính "còn trả được", `modules/order/models/return.ts`. Đây là hàm thuần, không đụng database, nên test rất dễ:

```ts
const left = new Map(bought.map((line) => [line.skuId, line.quantity]))              // ① đã mua
const counted = requests.filter((request) => request.status !== 'REJECTED')          // ② bỏ yêu cầu bị từ chối
for (const { skuId, quantity } of counted.flatMap((request) => request.items)) {
  left.set(skuId, (left.get(skuId) ?? 0) - quantity)                                 // ③ trừ dần
}
return left
```

Ví dụ Minh mua 3 đôi size 42. Đã xin trả 1 (được duyệt), và 1 lần xin trả 2 (bị từ chối). Còn trả được: 3 − 1 = 2.

**Khi trục trặc**

| Chuyện gì | Hệ thống làm gì |
|---|---|
| Đơn chưa giao, hoặc quá 30 ngày | `RETURN_NOT_ALLOWED` |
| Xin trả nhiều hơn số còn lại | Báo ngay ở ô số lượng |
| Đơn COD không nhập tài khoản ngân hàng | Báo lỗi ở ô đó: COD không có cổng nào để hoàn về |
| Bấm gửi hai lần | Lần sau đợi khoá, thấy số còn lại đã giảm, bị từ chối |

**Tiền hoàn** bằng giá món trả, trừ phần giảm giá chia theo tỷ lệ. Phí giao không hoàn.

```ts
return value - Math.ceil((order.discount * value) / order.subtotal)
```

**Vì sao làm tròn lên phần trừ.** Minh mua 3 món giá 100.000₫, giảm 10.000₫, trả 290.000₫. Mỗi món gánh 3.333,33₫ giảm giá.

| Làm tròn phần trừ | Hoàn mỗi món | Trả cả 3 lần |
|---|---|---|
| Xuống: trừ 3.333 | 96.667 | 290.001, cửa hàng trả thừa 1₫ |
| **Lên: trừ 3.334** | 96.666 | 289.998, không bao giờ vượt |

Một đồng thì nhỏ, nhưng sổ sách lệch là không đối được, và luật "không hoàn quá số đã thu" sẽ từ chối lần hoàn cuối.

**Database**

`GET/POST /orders/{code}/returns` · lỗi `RETURN_NOT_ALLOWED`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;                   -- [tay]
SELECT … FROM order_returns r JOIN order_return_items i ON i.return_id = r.id
  WHERE r.order_id = $1;                                                 -- đã xin trả bao nhiêu
INSERT INTO order_returns (order_id, reason, refund_amount, bank_name, bank_account, bank_holder) VALUES (…);
INSERT INTO order_return_items (return_id, sku_id, quantity) VALUES (…);
INSERT INTO outbox_events (…) VALUES ('RETURN_UPDATED', …);
COMMIT;
```

### UC-38. Xử lý đổi trả

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/returns`, `POST /admin/returns/{id}/transitions` |
| **Code API** | Module `order`: `http/return.controller.ts` → `services/return-admin.service.ts` → `repositories/return.repository.ts` |
| **Code web** | `features/admin/components/return-actions.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Máy trạng thái](#118-máy-trạng-thái) |

**Tình huống.** Tuấn duyệt yêu cầu, nhận hàng về. Lan hoàn tiền.

**Luồng**

1. Tuấn duyệt hoặc từ chối yêu cầu.
2. Hàng về tới kho, Tuấn kiểm rồi bấm **Đã nhận hàng**, chọn có nhập lại kho hay không.
3. Lan chuyển tiền cho khách, rồi bấm **Đã hoàn tiền**.

![Đổi trả và hoàn tiền](so-do/hinh/41-doi-tra.svg)

**Đọc code**

```ts
const allowed = nextReturnStatuses(current.status).includes(to)          // ①
if (!allowed || !(await updateReturnStatus(change, tx))) { … 'INVALID_TRANSITION' }  // ②
if (to === 'RECEIVED' && restock) {                                      // ③
  await markStockChanges({ reason: 'RETURN_RECEIVED', orderId: current.orderId, actorId }, tx)
  for (const line of current.items.toSorted(bySkuId)) {
    await incrementStock(line.skuId, line.quantity, tx)
  }
}
if (to === 'REFUNDED') await refundReturn(current, actorId, tx)          // ④
…
await insertOutboxEvent({ type: 'RETURN_UPDATED', orderId: current.orderId, payload }, tx)  // ⑤
…
await recordAudit({ ...log, action: 'return.transition', after }, tx)    // ⑥
```

- ① Mũi tên này có trong sơ đồ không?
- ② UPDATE kèm điều kiện "trạng thái vẫn là trạng thái cũ". Hai người cùng bấm "Đã nhận hàng" chỉ một người thắng, hàng không nhập kho hai lần.
- ③ Nhận hàng thì cộng lại kho, nếu hàng còn bán được.
- ④ Hoàn tiền đi qua `writeRefund` ở [UC-32](#uc-32-ghi-nhận-hoàn-tiền).
- ⑤⑥ Phiếu gửi thư và nhật ký, cùng transaction. Bước nào Minh cũng nhận email.

Trước đoạn này, đơn đã được khoá rồi yêu cầu mới được đọc lại, đúng thứ tự khoá chung của hệ thống.

**Hai luật nữa**

- Từ chối phải ghi lý do.
- Tuấn không thấy nút **Hoàn tiền** và cũng không thấy số tài khoản ngân hàng của khách. Chỉ người có quyền `refund:record` mới thấy, vì chỉ người đó cần chuyển tiền.

**Dùng xong thì bỏ.** Số tài khoản chỉ cần để chuyển tiền hoàn. Yêu cầu đóng được 30 ngày thì worker xoá nó, không đợi khách yêu cầu. Để 30 ngày là để tra khi khách báo chưa nhận được tiền. Dữ liệu không còn giữ thì không lộ được.

```ts
where: {
  status: { in: ['REFUNDED', 'REJECTED'] },     // ① đã đóng: không đổi gì nữa
  updatedAt: { lt: before },                    // ② nên lần sửa cuối chính là lúc đóng
  bankAccount: { not: null },
},
data: { bankName: null, bankAccount: null, bankHolder: null },
```

Việc này tên `bank-account-purge`, chạy mỗi giờ. Chạy trùng hay chạy lại cũng ra cùng kết quả.

**Database**

`GET /admin/returns`, `POST /admin/returns/{id}/transitions` · lỗi `INVALID_TRANSITION`, `FORBIDDEN`

```sql
BEGIN;
SELECT id FROM orders WHERE id = $1 FOR NO KEY UPDATE;
UPDATE order_returns SET status = 'RECEIVED'
  WHERE id = $2 AND status = 'APPROVED';                                 -- [Prisma] 0 dòng = người khác làm rồi
UPDATE skus SET stock = stock + $3, version = version + 1 WHERE id = $4; -- [tay] chỉ khi nhập lại
INSERT INTO refunds (order_id, return_id, payment_id, amount, created_by) VALUES (…);  -- khi REFUNDED
INSERT INTO outbox_events (…) VALUES ('RETURN_UPDATED', …);
INSERT INTO audit_logs (…, action) VALUES (…, 'return.transition');
COMMIT;                                                                  -- refunds.return_id UNIQUE: một yêu cầu hoàn một lần
```

---

## 8. Thứ Bảy: Lan nhìn lại tuần

### UC-39. Doanh thu và việc cần làm

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/dashboard` |
| **Code API** | Module `dashboard`: `http/dashboard.controller.ts` → `services/dashboard.service.ts`, `services/daily-sales.service.ts` → `repositories/sales.repository.ts` |
| **Code web** | `features/admin/components/sales-panel.tsx` |
| **Kỹ thuật** | [Index](#1114-index) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Lan mở trang tổng quan.

![Doanh thu: ngày đã qua không đổi nữa](so-do/hinh/42-doanh-thu.svg)

Trang hiện doanh thu so với kỳ trước, hàng bán chạy, và **việc đang chờ**: đơn chờ xác nhận, tiền chờ hoàn, yêu cầu trả, size hết hàng, đánh giá mới.

**Luật tính doanh thu**

- Tiền bán tính vào **ngày giao**.
- Tiền hoàn trừ vào **ngày hoàn**, không sửa ngược về ngày giao.

**Vì sao luật như vậy.** Nhờ đó con số của một ngày đã qua **không bao giờ đổi**, nên chốt được vào bảng tổng. Giống sổ thu chi: không ai cộng lại hoá đơn cả năm mỗi lần muốn xem.

**Đọc code**

```ts
const stored = await findStoredSales(since)                                   // ① các ngày đã chốt
const last = stored.at(-1)?.date
const live = await findDailySales(startOf(last === undefined ? since : addDays(last, 1)))  // ② phần chưa chốt
return [...stored, ...live]                                                   // ③ ghép lại
```

- ① Đọc từ bảng `daily_sales`, mỗi ngày một dòng.
- ② Chỉ tính trực tiếp từ sau ngày chốt cuối, thường là hôm nay.

**Kết quả đo:** xem 180 ngày với 1 triệu đơn giảm từ 116 ms xuống 8 ms.

Worker chốt ngày sau nửa đêm 10 phút, để transaction bắt đầu lúc 23:59 kịp hoàn tất. Ngày tính theo giờ Việt Nam. Các truy vấn của trang được xếp để dùng ít kết nối, nên Lan mở trang không làm khách đặt hàng phải chờ.

**Database**

`GET /admin/dashboard` · bảng `daily_sales`, `orders`, `refunds`

```sql
SELECT date, revenue, orders FROM daily_sales WHERE date >= $1;          -- ngày đã chốt

-- [tay] ngày chưa chốt: tiền bán theo ngày GIAO, trừ tiền hoàn theo ngày HOÀN
SELECT to_char(at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS date,
      sum(revenue) AS revenue, sum(orders) AS orders
FROM (
  SELECT o.delivered_at AS at, o.subtotal - o.discount AS revenue, 1 AS orders
  FROM orders o WHERE o.delivered_at >= $2
  UNION ALL
  SELECT r.created_at, -r.amount, 0 FROM refunds r
  WHERE r.return_id IS NOT NULL AND r.created_at >= $2
) AS entries
GROUP BY 1 ORDER BY 1;

-- index chứa sẵn cột cần cộng, khỏi phải mở bảng
CREATE INDEX orders_delivered_at_idx ON orders (delivered_at)
  INCLUDE (id, subtotal, discount) WHERE delivered_at IS NOT NULL;
```

### UC-40. Xuất CSV

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/exports/orders.csv`, `…/revenue.csv` |
| **Code API** | Module `dashboard`: `http/export.controller.ts` → `services/export.service.ts` → `repositories/export.repository.ts` |
| **Code web** | `features/admin/components/export-panel.tsx` |
| **Kỹ thuật** | [Phân trang](#1115-phân-trang-offset-và-keyset) |

**Tình huống.** Lan xuất đơn hàng ra Excel cho kế toán.

![Xuất CSV từng lô](so-do/hinh/43-xuat-csv.svg)

**Luồng.** Chọn khoảng ngày (tối đa một năm), server đọc từng lô 500 dòng và ghi dần ra file, không gom cả file vào bộ nhớ.

**Đọc code: đọc từng lô**, `modules/dashboard/services/export.service.ts`

```ts
export async function* exportOrders({ from, to }: ExportRangeQuery): AsyncGenerator<string> {   // ①
  yield CSV_BOM + csvLine(ORDER_HEADER)                                                         // ②
  …
  for (;;) {
    const rows = await findOrdersToExport({ … })
    if (rows.length > 0) yield rows.map(orderLine).join('')                                     // ③
    if (rows.length < BATCH) return                                                             // ④
    after = rows.at(-1)!.id                                                                     // ⑤
  }
}
```

- ① `function*` là hàm **trả lời nhiều lần**. Mỗi `yield` đưa ra một mẩu rồi tạm dừng, tới khi bên nhận lấy tiếp.
- ② Mẩu đầu: BOM và tên cột.
- ③ Mỗi lô 500 đơn thành một mẩu.
- ④ Lô không đầy nghĩa là đã hết.
- ⑤ Nhớ đơn cuối cùng. Lô sau bắt đầu **ngay sau nó**, thay vì đếm lại từ đầu. Cách này gọi là [keyset](#1115-phân-trang-offset-và-keyset).

Bên gửi, `export.controller.ts`:

```ts
await exportService.recordExport(report, range, authOf(req).userId)   // ghi nhật ký TRƯỚC khi gửi byte nào
res.attachment(`${name}-${range.from}-${range.to}.csv`)
await pipeline(Readable.from(rows(range)), res)                       // nối nguồn vào câu trả lời
```

`pipeline` chỉ lấy mẩu tiếp theo khi mạng của Lan đã nhận xong mẩu trước. Vì vậy 100.000 đơn vẫn chỉ tốn bộ nhớ của khoảng 500 đơn.

**Ba chi tiết**

- Ngăn cột bằng `;` và có ký hiệu BOM ở đầu file, để Excel mở đúng tiếng Việt.
- **Chống chèn công thức:** khách đặt tên kiểu `=HYPERLINK(…)` thì Excel sẽ chạy nó. Ô bắt đầu bằng `= + - @` được vô hiệu hoá.
- File đơn có tên và email khách, nên mỗi lần xuất đều ghi nhật ký (`recordExport`).

```ts
const FORMULA_START = /^[=+\-@\t\r]/
…
const start = FORMULA_START.test(value) ? `'${value}` : value   // thêm dấu nháy: Excel coi là chữ
```

**Database**

`GET /admin/exports/orders.csv`, `…/revenue.csv`

```sql
SELECT … FROM orders WHERE created_at >= $1 AND created_at < $2 …        -- [Prisma] đọc từng lô 500
INSERT INTO audit_logs (…) VALUES (…);                                   -- ai đã xuất khoảng nào
```

### UC-41. Đổi vai trò, khoá tài khoản

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/users`, `PATCH /admin/users/{id}` |
| **Code API** | Module `account`: `http/user-admin.controller.ts` → `services/user-admin.service.ts` → `repositories/user-admin.repository.ts` |
| **Code web** | `features/admin/components/users-table.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Tránh N+1](#1113-n1) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) |

**Tình huống.** Lan khoá tài khoản của một người phá rối.

**Luồng.** Dùng chung hàm với [UC-01](#uc-01-phân-quyền-nhân-viên). Khoá tài khoản thì thu hồi luôn mọi phiên.

**Đọc code**

```ts
if (id === actorId) {                                                          // ①
  throw new AppError('FORBIDDEN', { detail: 'Bạn không tự đổi vai trò hay khoá mình được.' })
}
return withUserLock(id, async (tx) => {                                        // ②
  …
  if (isLocked !== undefined && isLocked !== wasLocked) {                      // ③
    const change = { before: { isLocked: wasLocked }, after: { isLocked } }
    await recordAudit({ ...log, ...change, action: 'user.lock' }, tx)
    if (isLocked) await revokeUserTokens({ userId: id }, now, tx)              // ④
  }
```

- ① Không tự khoá mình.
- ② Khoá dòng của **người bị sửa**, không phải của Lan.
- ③ Chỉ làm khi thật sự đổi. Bấm hai lần không có hai dòng nhật ký.
- ④ Khoá thì đuổi khỏi mọi thiết bị.

**Khoá có tác dụng ngay không?** Trang quản trị: ngay, vì mỗi request `/admin` đọc lại vai trò. Phía khách: access token đang có còn sống tối đa 15 phút, rồi không xin được token mới. Đây là cái giá của token tự chứa thông tin: đổi lại, mỗi request của khách không phải hỏi database.

**Danh sách tài khoản và lỗi N+1.** Mỗi dòng hiện cả số đơn của người đó. Cách viết ngây thơ là lấy 20 người rồi hỏi 20 câu đếm. Stride hỏi một câu cho cả 20:

```ts
const counts = await db.order.groupBy({
  by: ['userId'],
  where: { userId: { in: rows.map((row) => row.id) } },
  _count: true,
})
const byUser = new Map(counts.map(({ userId, _count }) => [userId, _count]))
return rows.map((row) => ({ ...row, orderCount: byUser.get(row.id) ?? 0 }))
```

**Vì sao thu hồi trong cùng một khoá.** Việc khoá và việc xoay token ([UC-13](#uc-13-giữ-phiên-và-đăng-xuất)) đều khoá dòng tài khoản, nên chạy lần lượt. Không phiên nào đang xoay dở mà lọt lại được.

Đăng nhập vào tài khoản bị khoá chỉ báo `ACCOUNT_LOCKED` **sau khi** đúng mật khẩu, để người lạ không dò được tài khoản nào đang bị khoá.

**Database**

`GET /admin/users`, `PATCH /admin/users/{id}` · lỗi `FORBIDDEN`

```sql
SELECT id, email, full_name, role, locked_at, created_at FROM users
  WHERE …tìm theo search_text, vai trò… ORDER BY created_at DESC, id DESC LIMIT 20;
-- khoá tài khoản (cùng transaction với các câu ở UC-01)
UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL;
```

### UC-42. Xem nhật ký

| Bản đồ | |
|---|---|
| **Gọi** | `GET /admin/audit-logs` |
| **Code API** | Module `audit`: `http/audit.controller.ts` → `services/audit.service.ts` → `repositories/audit.repository.ts` |
| **Code web** | `features/admin/components/audit-table.tsx` |
| **Kỹ thuật** | [Transaction](#111-transaction-và-tx) · [Phân trang](#1115-phân-trang-offset-và-keyset) |

**Tình huống.** Lan hỏi: "Ai sửa tồn đôi này hôm qua?" rồi gõ mã style vào ô tìm.

![Nhật ký: chỉ thêm, không sửa](so-do/hinh/44-nhat-ky.svg)

**Luồng.** Lọc theo người làm, loại việc, tên hay mã. Mỗi dòng có giá trị trước và sau.

**Đọc code: dòng nhật ký được ghi ra sao**, `modules/audit/services/audit.service.ts`

```ts
export async function recordAudit(entry: AuditEntry, tx: Db): Promise<void> {   // ①
  if (changesNothing(entry)) return                                             // ②
  await insertAuditLog(entry, tx)
}
```

- ① Tham số `tx` là **bắt buộc**. Không ai gọi được hàm này ngoài một transaction, nên không có chuyện sửa thành công mà thiếu nhật ký, hay ngược lại.
- ② Bấm lưu mà không đổi gì thì không ghi.

**Đọc code: tìm**

```ts
...(target !== undefined && { action: { startsWith: `${target}.` } }),
...(actor !== undefined && { actor: await findUserFilter(actor, db) }),
...(q !== undefined && { searchText: { contains: await findSearchTerm(q, db) } }),
```

Mỗi bộ lọc chỉ góp một điều kiện khi Lan có chọn. Tên hành động đặt theo mẫu `đối-tượng.việc` (`sku.stock`, `order.refund`), nên lọc "mọi việc về kho" chỉ là "bắt đầu bằng `sku.`".

**Nhật ký không sửa, không xoá được**, chặn ở hai lớp:

| Lớp | Chặn ai |
|---|---|
| Quyền (`REVOKE`) | Tài khoản database của ứng dụng, kể cả khi kẻ xấu chiếm được API |
| Trigger | Mọi câu sửa, xoá, kể cả chạy nhầm bằng tài khoản chủ database |

Nhật ký sửa được thì không còn là bằng chứng.

**Database**

`GET /admin/audit-logs`

```sql
SELECT … FROM audit_logs WHERE …người làm, hành động, search_text…
ORDER BY created_at DESC LIMIT $1 OFFSET $2;

-- không ai sửa, xoá được, kể cả code có lỗi
CREATE TRIGGER audit_logs_no_update_delete BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();                -- hàm này chỉ RAISE EXCEPTION
REVOKE UPDATE, DELETE ON audit_logs FROM stride_app;                     -- tài khoản của app
```

---

## 9. Chủ Nhật: 1.000 người, 100 đôi

### UC-43. Đặt lịch mở bán

| Bản đồ | |
|---|---|
| **Gọi** | `GET/POST /admin/drops`, `PATCH/DELETE /admin/drops/{id}` |
| **Code API** | Module `catalog`: `http/drop-admin.controller.ts` → `services/drop-admin.service.ts` → `repositories/drop.repository.ts` |
| **Code web** | `features/admin/components/drop-sheet.tsx` |
| **Kỹ thuật** | [Khoá, chống deadlock](#112-khoá-dòng-khoá-theo-tên-và-deadlock) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Phúc hẹn giờ bán một phối màu giới hạn.

**Luồng.** Chọn phối màu, giờ mở, giờ đóng. Đợt chưa kết thúc thì phối màu đó **không bỏ giỏ được**, chỉ "Mua ngay".

**Đọc code**

```ts
if (input.opensAt <= now) throw fieldError('opensAt', 'Giờ mở bán phải ở tương lai')  // ①
return runInTransaction(async (tx) => {
  const colorway = await lockColorwayById(input.colorwayId, tx)                       // ②
  …
  await assertFreeWindow(input, tx)                                                   // ③
  const id = await insertDrop(input, tx)
```

- ② Khoá phối màu.
- ③ Không được chồng giờ với đợt khác của cùng phối màu. Phải khoá trước, nếu không hai người cùng tạo đều thấy "chưa có đợt nào".

![Đặt lịch mở bán: thế nào là chồng giờ](so-do/hinh/45-lich-mo-ban.svg)

Câu kiểm chồng giờ, `modules/catalog/repositories/drop.repository.ts`:

```ts
opensAt: { lt: endsAt },
endsAt: { gt: opensAt },
```

| Đợt đã có | Đợt mới | Chồng? |
|---|---|---|
| 20:00 → 22:00 | 21:00 → 23:00 | Có: 20:00 < 23:00 và 22:00 > 21:00 |
| 20:00 → 22:00 | 18:00 → 23:00 (bao trùm) | Có |
| 20:00 → 22:00 | 22:00 → 23:00 (nối đuôi) | Không: 22:00 không lớn hơn 22:00 |

Hai điều kiện này bắt được mọi kiểu chồng. Cách hay viết sai là chỉ kiểm "giờ mở mới có nằm trong đợt cũ không": trường hợp bao trùm sẽ lọt.

Đợt **đã mở** thì không đổi được giờ mở và không xoá được, vì có thể đã có đơn. Muốn dừng thì sửa giờ đóng.

**Ai chặn việc bỏ giỏ?** Server, ở hai chỗ: lúc thêm vào giỏ và lúc báo giá, đặt hàng. Cả hai trả `DROP_ONLY`. Phải kiểm cả lúc đặt, vì khách có thể đã bỏ giỏ từ hôm trước, khi đợt chưa được lên lịch.

**Database**

`GET/POST /admin/drops`, `PATCH/DELETE /admin/drops/{id}`

```sql
SELECT count(*) FROM drops
  WHERE colorway_id = $1 AND opens_at < $3 AND ends_at > $2;             -- [Prisma] hai đợt có chồng giờ?
INSERT INTO drops (colorway_id, opens_at, ends_at) VALUES ($1, $2, $3);  -- CHECK (ends_at > opens_at)
```

Hai khoảng thời gian chồng nhau khi cái này **bắt đầu trước khi cái kia kết thúc**, và ngược lại.

### UC-44. Xem đợt mở bán, đếm ngược

| Bản đồ | |
|---|---|
| **Gọi** | `GET /drops` |
| **Code API** | Module `catalog`: `http/catalog.controller.ts` → `services/drop.service.ts` → `repositories/drop.repository.ts` |
| **Code web** | `app/routes/drops/drops-page.tsx` |
| **Kỹ thuật** | [Cache, single-flight](#1110-cache-và-single-flight) · [Thời gian là tham số](#1119-thời-gian-là-tham-số) |

**Tình huống.** Trước giờ mở, hàng nghìn người liên tục tải lại trang.

![Đếm ngược theo giờ của server](so-do/hinh/46-dem-nguoc.svg)

**Đọc code**

```ts
const upcomingDrops = shareFor(config.CACHE_URL === undefined ? 0 : 1000, (now) =>
  findUpcomingDrops(now),
)
```

`shareFor` giữ kết quả lại **1 giây**. 1.000 request trong một giây chỉ tốn một lần đọc database.

**Đồng hồ máy khách sai thì sao?** Phản hồi kèm giờ của server, web đếm ngược theo giờ đó.

**Database**

`GET /drops` · đọc tối đa một lần mỗi giây

```sql
SELECT … FROM drops d JOIN colorways c ON c.id = d.colorway_id …         -- [Prisma] kèm ảnh, size
WHERE d.ends_at > now() AND c.is_active AND (sản phẩm đang bật)
ORDER BY d.opens_at, d.id;
```

### UC-45. Mua ngay

| Bản đồ | |
|---|---|
| **Gọi** | `POST /drops/{id}/orders` |
| **Code API** | Module `order`: `http/order.controller.ts` → `services/drop-purchase.service.ts` → `services/place-once.service.ts` → `repositories/order.repository.ts` |
| **Code web** | `features/drops/components/drop-buy.tsx` |
| **Kỹ thuật** | [UPDATE có điều kiện](#114-update-có-điều-kiện) · [Idempotency](#115-idempotency) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) · [Xếp hàng có trần](#1112-xếp-hàng-có-trần) |

**Tình huống.** 20:00, đợt mở bán. 1.000 người cùng bấm, chỉ có 100 đôi.

**Luật.** Mỗi người một đôi, chỉ trả qua VNPay, giữ suất 15 phút. Không có bảng "suất giữ" riêng: **đơn chưa trả chính là suất giữ**, quá hạn thì [UC-23](#uc-23-tự-huỷ-đơn-quá-hạn) huỷ và trả hàng về kho.

**Luồng**

![1.000 người, 100 đôi](so-do/hinh/47-mo-ban.svg)

1. Minh chọn size, bấm **Mua ngay**. Không qua giỏ.
2. Yêu cầu xếp hàng trong bộ nhớ, chưa giữ kết nối database nào.
3. Tới lượt: nếu size đã hết thì trả lời luôn.
4. Còn hàng thì mở transaction: kiểm đợt đang mở, Minh chưa mua đợt này, trừ kho, ghi đơn.
5. Minh nhận link VNPay và có 15 phút để trả.

**Đọc code**

```ts
return inTurn(async () => {                                                    // ① xếp hàng
  if ((await findOrderByIdempotencyKey(userId, idempotencyKey)) === null)
    await guardAttempt('buyDrop', userId, now)                                 // ② chống bấm liên tục
  await assertNotSoldOut(purchase)                                             // ③ hết thì trả lời luôn
  const requestHash = dropRequestHash({ dropId, ...input })
  return placeOnce(purchase, requestHash, (tx) => createDropOrder(tx, purchase, requestHash))  // ④
})
```

| Bước | Chống cái gì |
|---|---|
| ① `inTurn` | Chỉ cho số giao dịch bằng nửa pool database chạy cùng lúc, nửa còn lại dành cho người đang xem hàng. Quá 1.000 người chờ thì trả `503` |
| ② `guardAttempt` | Một người bấm liên tục (tối đa 10 lần một phút) |
| ③ `assertNotSoldOut` | Đa số tới sau khi hết: trả lời bằng một câu đọc, không mở transaction |
| ④ `placeOnce` và `takeStock` | Đúng cơ chế của [UC-20](#uc-20-đặt-hàng): không trùng đơn, không bán lố |

③ chỉ là **đường tắt**, đọc ngoài khoá nên có thể lỡ nhịp. Ai lọt qua vẫn bị câu `UPDATE` có điều kiện chặn. Số lượt **đang chạy** được đếm chung cho mọi bản API qua Redis, mỗi chỗ có hạn 30 giây để tiến trình chết không giữ chỗ mãi. Hàng **đang chờ** thì riêng từng tiến trình.

**Khi trục trặc**

| Chuyện gì | Khách nhận |
|---|---|
| Bấm trước giờ mở, hoặc sau giờ đóng | `DROP_NOT_OPEN` (giờ của server, không phải của máy khách) |
| Đã mua ở đợt này rồi | `DROP_LIMIT`. Đếm dưới khoá khách, `UNIQUE (drop_id, user_id)` chặn lần cuối |
| Hết đôi | `OUT_OF_STOCK` |
| Bấm quá 10 lần một phút | `429` kèm `Retry-After` |
| Đã có 1.000 người chờ | `503` kèm `Retry-After`: báo ngay tốt hơn để chờ rồi hết giờ |
| Redis hỏng | Mỗi bản API tự giữ phần của mình, vẫn bán được |

**Vì sao cho ít người vào một lúc lại nhanh hơn.** Database chỉ có một số kết nối, như quầy thu ngân chỉ có vài máy.

```mermaid
flowchart TB
    subgraph Trước
    A[1.000 người mua] --> P1[chiếm hết kết nối]
    V1[Người đang xem giày] -.phải đợi.-> P1
    end
    subgraph Sau
    B[1.000 người mua] --> Q[xếp hàng ở cửa] --> P2[một nửa số kết nối]
    V2[Người đang xem giày] --> P3[nửa còn lại]
    end
```

| Đo trên máy dev | Trước | Sau |
|---|---|---|
| Người mua, p95 | 5 tới 6 giây | 2,8 tới 3,6 giây |
| Người chỉ xem, p99 | 4 tới 6 giây | 0,6 tới 1,4 giây |

(p95 = 3 giây nghĩa là 95 trên 100 request xong trong 3 giây.)

Bảng trên là kết quả của **ba** thay đổi cộng dồn, không riêng việc xếp hàng: nâng số kết nối của Nginx (hết lỗi mất kết nối), trả lời "hết hàng" bằng một câu đọc, rồi mới tới giới hạn số lượt mua chạy cùng lúc. Bước cuối là bước kéo thời gian của người xem xuống rõ nhất. Số từng bước ở [Nhật ký hiệu năng](11-nhat-ky-hieu-nang.md).

Ít việc giành nhau thì mỗi việc xong sớm, còn đứng chờ trong bộ nhớ gần như không tốn gì.

**Kết quả đo:** đúng 100 đơn, không lỗi 5xx. Việc không bán lố đúng ngay từ đầu nhờ câu `UPDATE`; phần phải tối ưu là để người đang xem hàng không bị chậm.

**Database**

`POST /drops/{id}/orders` · lỗi `DROP_NOT_OPEN`, `DROP_LIMIT`, `OUT_OF_STOCK`

```sql
SELECT id, stock FROM skus WHERE id IN ($1);                             -- đường tắt, KHÔNG khoá: hết thì trả lời luôn

BEGIN;
SELECT id FROM users WHERE id = $2 FOR NO KEY UPDATE;
SELECT count(*) FROM orders WHERE drop_id = $3 AND user_id = $2;         -- mua rồi thì DROP_LIMIT
UPDATE skus SET stock = stock - 1, reserved = reserved + 1, version = version + 1
  WHERE id = $1 AND stock >= 1;                                          -- chốt chặn thật
INSERT INTO orders (…, drop_id, payment_method) VALUES (…, $3, 'ONLINE');  -- UNIQUE (drop_id, user_id)
… (order_items, history, outbox, payments như UC-20)
COMMIT;
```

---

## 10. Hậu trường

Những việc khách không nhìn thấy, nhưng thiếu thì cửa hàng không đứng được.

### UC-46. Giới hạn số lần gọi

| Bản đồ | |
|---|---|
| **Gọi** | Đứng trước mọi endpoint |
| **Code API** | Thư mục `shared/`: `http/ip-rate-limit.ts`, `services/attempt-limit.service.ts` → `infra/rate-counter.ts` |
| **Kỹ thuật** | [Hạn chờ, ngắt mạch, dự phòng](#119-hạn-chờ-ngắt-mạch-đối-soát) · [Giới hạn số lần gọi](#1111-giới-hạn-số-lần-gọi) |

**Tình huống.** Một máy gọi API hàng nghìn lần một phút.

![Giới hạn số lần gọi](so-do/hinh/49-gioi-han.svg)

| Loại | Ví dụ |
|---|---|
| Chung theo IP | 300 request mỗi phút cho cả API |
| Theo việc | Bảng dưới |

| Việc | Đếm theo | Giới hạn |
|---|---|---|
| Đăng nhập | cặp email + IP | 5 lần / 15 phút |
| Đăng nhập | IP | 100 lần / 15 phút |
| Đăng nhập | email | 100 lần / 1 giờ |
| Đăng ký | IP | 20 lần / 1 giờ |
| Tra mã giảm giá | khách | 30 lần / 15 phút, mã đúng thì trả lại lượt |
| Thanh toán lại | khách | 5 lần / 15 phút |
| Mua ở đợt mở bán | khách | 10 lần / 1 phút |

**Vì sao đăng nhập cần tới ba bộ đếm?** Mỗi bộ chặn một kiểu tấn công:

- Cặp email + IP: một máy dò mật khẩu của một người.
- IP: một máy thử nhiều email, mỗi email một hai lần.
- Email: nhiều máy cùng dò một người. Trần này đặt cao, nếu không kẻ xấu cố tình gõ sai để khoá người khác ra ngoài.

**Cách làm.** Bộ đếm nằm ở Redis, đếm và đặt hạn trong **một bước** bằng script Lua. Quá mức thì trả `429` kèm `Retry-After` (bao lâu nữa thử lại).

**Đọc code**, `shared/infra/rate-counter.ts`

```lua
local start = tonumber(redis.call('HGET', KEYS[1], 'start'))
if not start or now - start >= window then          -- ①
  start = now
  redis.call('HSET', KEYS[1], 'start', now, 'hits', 0)
  redis.call('PEXPIRE', KEYS[1], window)            -- ②
end
return { redis.call('HINCRBY', KEYS[1], 'hits', 1), start }   -- ③
```

- ① Chưa có cửa sổ, hoặc cửa sổ cũ đã hết: mở cửa sổ mới, đếm từ 0.
- ② Đặt hạn để Redis tự xoá, không phải dọn.
- ③ Tăng một và trả số đếm.

**Vì sao phải là script?** Tách thành ba lệnh "đọc, so, ghi" thì hai request có thể cùng đọc số 4, cùng nghĩ mình là lần thứ 5, và cả hai lọt. Redis chạy trọn một script rồi mới chạy lệnh khác, nên không ai chen vào.

Nơi dùng, `shared/http/ip-rate-limit.ts`:

```ts
const { hits, windowStart } = await rateCounter.hit(key, rule.windowMs, now)
if (hits > rule.max) {
  const retryAfter = retryAfterSeconds(windowStart, rule.windowMs, now)
  throw new AppError('TOO_MANY_REQUESTS', { … })
}
next()
```

**Đếm trước, làm sau.** Đăng nhập đếm lượt trước khi băm mật khẩu. Đếm sau thì 100 request cùng lúc đều kịp chạy phần tốn kém rồi mới bị chặn.

**Điểm yếu của cửa sổ cố định:** gọi 300 lần ở giây 59 và 300 lần ở giây 61 thì lọt 600 lần trong 2 giây. Với mục đích chống spam thì chấp nhận được, đổi lại code ngắn và mỗi khoá chỉ có hai con số.

**Redis hỏng thì sao?** Mỗi tiến trình tự đếm trong bộ nhớ: kém chính xác hơn nhưng cửa vẫn đóng.

**Database**

Bộ đếm nằm ở **Redis**, không ghi database: ghi một dòng cho mỗi request sẽ làm chính database thành chỗ nghẽn.

### UC-47. Cache danh mục

| Bản đồ | |
|---|---|
| **Gọi** | `GET` danh mục và sản phẩm |
| **Code API** | Thư mục `shared/`: `http/catalog-cache.ts` → `infra/catalog-cache.ts`; lớp ngoài ở `infra/nginx/templates/stride.conf.template` |
| **Kỹ thuật** | [Hạn chờ, ngắt mạch, dự phòng](#119-hạn-chờ-ngắt-mạch-đối-soát) · [Cache, single-flight](#1110-cache-và-single-flight) · [Map](#1116-map-tra-nhanh-trong-bộ-nhớ) |

**Tình huống.** Danh mục được đọc rất nhiều, sửa rất ít. Trả lời lại cùng một câu hàng nghìn lần là phí.

**Cache là chép sẵn câu trả lời.** Nhân viên bị hỏi mãi "giày chạy giá bao nhiêu" thì dán tờ giá ra cửa.

**Luồng.** Một request danh mục đi qua các lớp, trúng ở đâu thì dừng ở đó:

![Các lớp cache của danh mục](so-do/hinh/50-cache.svg)

**Vì sao cần cả Nginx lẫn Redis.** Redis đỡ cho **database**, Nginx đỡ cho **API**. Request trúng Redis vẫn phải chạy qua Node, request trúng Nginx thì không.

| Giai đoạn | Đo được (máy dev) |
|---|---|
| Chưa cache | Gãy ở 120 người, 270 request mỗi giây |
| Thêm Redis | 200 người, 540 request mỗi giây, p95 1.305 → 195 ms |
| Thêm Nginx giữ 2 giây | 1.032 → 14.718 request mỗi giây |

(Hai dòng sau đo ở hai đợt khác nhau nên không so thẳng với nhau.)

**Cái khó của cache là lúc dữ liệu đổi.** Thay vì đi tìm xoá từng tờ giá, ta **đánh số đợt in**:

```mermaid
flowchart LR
    A[Đang ở đợt 5<br/>catalog:5:/products] -->|Phúc sửa giá| B[Sang đợt 6]
    B --> C[Tìm catalog:6:/products<br/>chưa có nên đọc database]
```

**Đọc code**

```ts
const version = (await redis.get(VERSION_KEY)) ?? '0'   // ① đang ở đợt nào
const key = `catalog:${version}:${path}`                // ② khoá gồm số đợt
```

Nhân viên ghi thành công thì tăng số đợt, mọi bản cũ không ai đọc nữa và tự hết hạn. Lớp Nginx không xoá chủ động được nên chỉ giữ 2 giây.

**Đọc code: middleware cache**, `shared/http/catalog-cache.ts`

```ts
const entry = await catalogCache.open(pathOf(req))                                 // ①
let shared = entry.body ?? undefined
const other = entry.key === null ? undefined : reading.get(entry.key)
if (shared === undefined && other !== undefined) shared = await other              // ②
…
if (shared !== undefined) {                                                        // ③
  open()
  res.type('json').send(shared)
  return
}
const publish = lead(entry.key, res)                                               // ④
const json = res.json.bind(res)
res.json = (data) => {                                                             // ⑤
  if (res.statusCode === 200) {
    open()
    const body = JSON.stringify(data)
    publish(body, entry.save(body))
  }
  return json(data)
}
next()
```

- ① Hỏi Redis.
- ② Chưa có, nhưng đang có người đi lấy: chờ chung kết quả đó.
- ③ Có rồi thì trả luôn. Không gọi `next()`, nên controller và database không chạy.
- ④ Không có gì: tự nhận việc đi lấy, và ghi tên vào `Map` để người sau biết mà chờ.
- ⑤ Thay hàm `res.json` bằng bản của mình. Controller gọi `res.json(…)` như thường, còn middleware tranh thủ cất một bản. **Controller không hề biết có cache.** Chỉ cất câu trả lời 200, không cất lỗi.

Gắn cache cho một URL chỉ là thêm một chữ ở `routes`:

```ts
productRouter.get('/products', cacheCatalog, getProducts)
productRouter.get('/products/:slug', cacheCatalogByPath, getProduct)
```

`cacheCatalogByPath` bỏ phần sau dấu `?`. Trang chi tiết không nhận tham số, nên ai gõ `?x=1`, `?x=2`… vẫn trúng cùng một bản, không dội được xuống database.

Lớp Nginx, `infra/nginx/templates/stride.conf.template`:

```nginx
proxy_cache catalog;
proxy_cache_key $request_uri;
proxy_cache_lock on;                     # nhiều request cùng URL: một cái đi lấy, còn lại chờ
proxy_ignore_headers Cache-Control;      # chỉ nghe X-Accel-Expires do API gửi
```

**Hai cái bẫy**

- Phải đọc số đợt **trước** khi đọc database. Làm ngược, một bản tính từ dữ liệu cũ có thể bị cất vào đợt mới.
- **Giẫm đạp:** bản cache vừa hết hạn, 200 request cùng thấy trống và cùng đọc database. Một `Map` giữ việc đang đọc, request sau chờ kết quả của request đầu. Nginx làm tương tự bằng `proxy_cache_lock`.

**Đánh đổi:** khách có thể thấy dữ liệu cũ vài giây. Giá lúc **đặt hàng** thì luôn đọc từ database.

**Database**

Cache nằm ở Redis và Nginx. Database chỉ bị hỏi khi cả hai đều chưa có. Các câu được cache là câu ở UC-07, 08, 09.

### UC-48. Theo dõi và cảnh báo

| Bản đồ | |
|---|---|
| **Gọi** | `GET /healthz`, `GET /readyz` |
| **Code API** | Thư mục `shared/`: `http/request-id.ts`, `http/error-handler.ts`, `infra/metrics.ts`, `infra/trace.ts`, `infra/repeat.ts`, `infra/shutdown.ts` |
| **Kỹ thuật** | [Hạn chờ, ngắt mạch, dự phòng](#119-hạn-chờ-ngắt-mạch-đối-soát) · [Kiểm ở biên](#1120-kiểm-dữ-liệu-ở-biên) |

**Tình huống.** Nửa đêm email ngừng gửi. Làm sao biết, và tìm nguyên nhân ở đâu?

![Theo dõi và cảnh báo](so-do/hinh/51-theo-doi.svg)

| Công cụ | Trả lời câu hỏi |
|---|---|
| Log JSON có `requestId` | Request này đã đi qua đâu? |
| Prometheus | Bao nhiêu request, bao nhiêu chậm, bao nhiêu lỗi? |
| Grafana | Nhìn biểu đồ, nhận cảnh báo |
| Tempo (OpenTelemetry) | Thời gian của một request nằm ở bước nào? |

Có cảnh báo cho: lỗi 5xx tăng, trang danh sách chậm hoặc lỗi nhiều, outbox kẹt, email hỏng, API hay worker không trả số đo, việc nền không chạy, chưa sao lưu, đĩa sắp đầy, không hỏi được VNPay, VNPay từ chối khoá, và so sổ cuối ngày có lệch.

**Ai canh người canh?** Grafana nằm cùng máy với trang. Cả máy chết thì nó chết theo, không ai báo. Nên cần một người đứng **ngoài** nhìn vào: dịch vụ bên ngoài gọi `https://stride.huzgle.me/readyz` vài phút một lần.

Mỗi lần gọi `/readyz` là một câu hỏi tới database, mà đường này ai cũng gọi được và không bị đếm lượt. Nginx chặn bằng cách nhớ câu trả lời 10 giây:

```nginx
location = /readyz {
    proxy_cache_key readyz;                                        # ①
    proxy_cache_valid 200 503 10s;                                 # ②
    proxy_cache_lock on;
    proxy_ignore_headers Cache-Control Expires Vary X-Accel-Expires;   # ③
    …
}
```

- ① Khoá cố định: gõ `?x=1`, `?x=2` vẫn trúng một bản.
- ② Nhớ cả lúc **hỏng**. Database đang yếu mà càng bị hỏi dồn thì càng khó dậy.
- ③ `Vary` bảo Nginx giữ mỗi `Origin` một bản. Nghe theo thì kẻ gian đổi `Origin` liên tục là lách được.

Đánh đổi: sự cố hiện ra trễ tối đa 10 giây.

**Đọc code: vòng lặp của việc nền**

```ts
running = task()                               // ① làm việc
  .then(succeeded, onError)                    // ② nhớ "lần thành công cuối"
  .finally(() => {
    if (!stopped) timer = setTimeout(tick, intervalMs)   // ③ xong mới hẹn lần sau
  })
```

Không dùng `setInterval`, vì một lần chạy chậm sẽ bị lần kế tiếp chồng lên.

**Lần theo một sự cố.** Hà báo: "Em bấm đặt hàng thì lỗi, màn hình ghi mã `a1b2…`."

1. Mã đó là `requestId`. Tìm trong log API: ra dòng `POST /api/v1/orders`, trả `503`, kèm lỗi gốc.
2. Dòng log có `traceId`. Mở trong Tempo: thấy request nằm chờ ở câu `UPDATE skus` gần 10 giây.
3. Vậy là có transaction khác giữ khoá dòng đó. Tìm trace nào đang giữ.

Vết còn nối được từ API sang worker. Lúc ghi phiếu outbox, `traceparent` được lưu cùng:

```ts
const traceParent = currentTraceParent()                                              // API: ghi lại dấu vết
…
await continueTrace(event.traceParent, `email ${event.type}`, async () => { … })      // worker: đi tiếp dấu vết đó
```

Nhờ vậy mở một đơn hàng là thấy cả lúc email của nó được gửi, dù hai việc chạy ở hai tiến trình.

**Tắt êm.** Nhận tín hiệu tắt thì ngừng nhận việc mới, đợi việc đang làm xong, rồi mới đóng Redis và database. Mọi chỗ chờ database đều có hạn; mất database thì trả `503` kèm `Retry-After`.

**Đọc code: tắt API**, `shared/infra/http-server.ts`

```ts
const closed = new Promise<void>((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()))                         // ①
})
server.prependListener('request', (_req, res) => res.setHeader('Connection', 'close'))   // ②
const sweep = setInterval(() => server.closeIdleConnections(), 100)                    // ③
```

- ① Thôi nhận kết nối mới, chờ kết nối cũ xong.
- ② Nginx giữ kết nối để dùng lại, nên nó không tự đóng. Dặn: "trả lời xong câu này thì đóng".
- ③ Kết nối đang rảnh thì đóng luôn.

Tối đa 25 giây, quá thì tự thoát. Docker cho 30 giây rồi mới giết, nên tiến trình luôn kịp ghi log.

**Database**

`GET /healthz`, `GET /readyz`

```sql
SELECT 1;                                                                -- [tay] database còn sống không

SELECT query, calls, total_exec_time FROM pg_stat_statements             -- câu nào tốn nhất
ORDER BY total_exec_time DESC LIMIT 10;
```

### UC-49. Sao lưu

| Bản đồ | |
|---|---|
| **Gọi** | 3 giờ sáng chụp, mỗi giờ chép lên R2 |
| **Code API** | Thư mục `shared/`: `infra/backup-offsite.ts`, `infra/backup-age.ts`; lịch chụp ở service `backup` của `compose.prod.yaml` |
| **Kỹ thuật** | [Idempotency](#115-idempotency) |

**Tình huống.** Đĩa máy chủ hỏng, hoặc ai đó chạy nhầm một câu `UPDATE` thiếu `WHERE`.

![Ba bản sao lưu, ba loại sự cố](so-do/hinh/52-sao-luu.svg)

| Bản lưu | Cứu được chuyện gì |
|---|---|
| Chụp ngay trước mỗi lần deploy (`predeploy.dump`) | Migration làm hỏng dữ liệu |
| Bản hằng ngày trên máy chủ, giữ 7 bản | Lỡ sửa, xoá nhầm trong tuần |
| Bản chép lên R2 (worker chép mỗi giờ) | Mất cả máy |

**Đọc code: bản hằng ngày**, trong `compose.prod.yaml`

```bash
until pg_dump -Fc -f "$file.tmp" && mv "$file.tmp" "$file"; do   # ①
  rm -f "$file.tmp"
  sleep 3600                                                     # ③
done
ls -1r stride-*.dump | tail -n +8 | xargs -r rm                  # ②
```

- ① Ghi ra file `.tmp`, xong hẳn mới đổi tên. Mất điện giữa chừng thì không có file "trông như bản sao lưu" mà hỏng.
- ② Chỉ xoá bản cũ **sau khi** bản mới đã xong. Giữ 7 bản mới nhất.
- ③ Hỏng thì một giờ sau thử lại.

**Đọc code: đúng 3 giờ sáng**

```bash
[ -f "stride-$(date -u +%F).dump" ] || dump               # ①
while true; do
  sleep $((86400 - ($(date -u +%s) - 72000) % 86400))     # ②
  dump
done
```

- ① Vừa khởi động mà hôm nay chưa có bản nào thì chụp ngay, không đợi tới đêm.
- ② Tính số giây tới 20:00 UTC kế tiếp, tức 3 giờ sáng Việt Nam (72.000 giây là 20 giờ).

**Vì sao không `sleep 86400` cho gọn.** Ngủ đúng 24 giờ thì giờ chụp là giờ container khởi động. Container khởi động lại lúc 8 giờ tối thì từ đó ngày nào cũng chụp vào 8 giờ tối, đúng lúc đông khách.

**Đọc code: chép lên R2**, `shared/infra/backup-offsite.ts`

```ts
if (!(await isStored(url, file))) {                                                     // ① đã có trên R2 chưa?
  const stored = await send(url, { method: 'PUT', body: await openAsBlob(file.path) })  // ② chưa thì gửi
  if (!stored.ok) throw new Error(`R2 PUT ${file.name}: ${stored.status}`)
  …
}
confirmedAt = file.modifiedAt                                                           // ③ nhớ tuổi bản đã chắc chắn có
```

Chạy mỗi giờ nhưng chỉ gửi khi cần, vì ① hỏi trước: cùng tên, cùng dung lượng thì thôi. Tuổi ở ③ được đưa lên Prometheus. Chưa xác nhận được bản nào thì tuổi là **vô hạn**, để cảnh báo kêu thay vì im lặng.

**Khôi phục thử**

```bash
# vào một database tạm, không đụng dữ liệu thật
createdb restore_check
pg_restore --exit-on-error -d restore_check /backups/stride-YYYY-MM-DD.dump
```

- Bản sao lưu **chưa khôi phục thử** thì chưa chắc dùng được, nên mỗi tháng thử một lần.
- Đơn đặt sau giờ chụp không có trong bản lưu. Lưu hằng ngày nghĩa là có thể mất tới một ngày dữ liệu.
- Bản lưu cũ quá 26 giờ thì có cảnh báo.

**Database**

`pg_dump` đọc một ảnh nhất quán của cả database mà không chặn người đang ghi. Không có câu SQL nào trong code ứng dụng.

### UC-50. Đưa bản mới lên

| Bản đồ | |
|---|---|
| **Gọi** | Tự chạy khi gộp vào `main` |
| **Script** | `.github/workflows/deploy.yml` → `infra/deploy/deploy.sh` |

**Tình huống.** Gộp code vào `main` trong lúc khách đang mua. Giống thay lốp khi xe đang chạy.

![Đưa bản mới lên mà khách không biết](so-do/hinh/53-deploy.svg)

**Đo được:** số lỗi 502 khi deploy lúc đang có tải giảm từ 34–431 xuống 0.

**Luồng:** gộp vào `main` → CI xanh → build image, quét lỗ hổng, đẩy lên kho image → SSH vào máy chủ chạy `deploy.sh`:

1. Kéo image mới về trước khi đổi bất cứ thứ gì.
2. Chụp database.
3. Chạy migration.
4. Bật API mới **cạnh** API cũ, đợi khoẻ, đợi Nginx nhận ra, rồi mới tắt cái cũ.
5. Hỏng thì quay về bản trước.

**Đọc code: bước 4**, hàm `roll_api` trong `infra/deploy/deploy.sh`

```bash
old=$(docker compose ps -q api)                                                       # ①
docker compose run --rm -T app-role </dev/null || return 1                            # ②
docker compose up -d --no-deps --no-recreate --scale api=$(($(wc -l <<<"$old") * 2)) api   # ③
for id in $new; do
  healthy "$id" && continue                                                           # ④
  …
  docker rm -f $new >/dev/null
  return 1
done
sleep 15                                                                              # ⑤
docker stop $old >/dev/null && docker rm $old >/dev/null                              # ⑥
```

- ① Nhớ container đang chạy.
- ② Chạy migration trước, để bản mới thấy đúng bảng.
- ③ Tăng gấp đôi số API. `--no-recreate` nghĩa là không đụng tới bản cũ.
- ④ Đợi bản mới khoẻ. Không khoẻ thì xoá **bản mới**, bản cũ vẫn đang phục vụ, khách không biết gì.
- ⑤ Nginx nhớ địa chỉ của API trong 10 giây. Chờ 15 giây để nó biết có bản mới.
- ⑥ Giờ mới tắt bản cũ, theo kiểu tắt êm ở [UC-48](#uc-48-theo-dõi-và-cảnh-báo).

**Khi trục trặc**

| Hỏng ở | Chuyện gì xảy ra |
|---|---|
| Không kéo được image | Dừng, chưa đổi gì |
| Migration lỗi | API cũ vẫn chạy, script quay về bản trước |
| Bản mới không khoẻ | Xoá bản mới, quay về bản trước |
| Bản mới khoẻ nhưng `/readyz` hay trang công khai lỗi | Quay về image trước |
| Hai lần deploy cùng lúc | Lần sau bị `flock` chặn |

**Khoá deploy chỉ làm được đúng một việc.** GitHub giữ một khoá SSH, nhưng máy chủ gắn khoá đó với một lệnh cố định: chạy `deploy.sh`. Thứ duy nhất gửi vào được là mã commit, và script chỉ nhận đúng 40 ký tự hex. Lộ khoá cũng không mở được cửa máy.

**Cái giá.** Có một lúc bản cũ và bản mới cùng dùng một database. Ví dụ muốn đổi tên cột `phone` thành `mobile`: đổi ngay thì bản cũ đang chạy sẽ lỗi. Phải chia ba lần deploy:

1. Thêm cột `mobile`, ghi cả hai.
2. Bản mới chỉ đọc `mobile`.
3. Lần sau nữa mới bỏ `phone`.

Quy tắc này gọi là **mở rộng trước, thu hẹp sau**. Nó cũng giúp quay lại bản cũ mà không phải đảo migration.

API và worker dùng tài khoản database chỉ được đọc ghi dữ liệu, nên lỡ có lỗ SQL injection cũng không xoá được bảng.

**Database**

Migration chạy trước khi bật bản mới. Ví dụ minh hoạ kiểu "mở rộng trước, thu hẹp sau" (không chép nguyên từ một migration nào):

```sql
SET lock_timeout = '5s';                        -- không đợi được khoá thì bỏ, đừng làm kẹt cả shop
ALTER TABLE orders ADD COLUMN delivered_at timestamptz;          -- bản cũ không biết cột này, vẫn chạy
CREATE INDEX CONCURRENTLY orders_delivered_at_idx ON orders (delivered_at);  -- tạo index mà không chặn ghi
-- bỏ cột cũ để dành cho lần deploy sau
```

---

## 11. Cẩm nang kỹ thuật

Phần này gom các kỹ thuật đã gặp thành từng bài ngắn. Mỗi bài có đủ bốn ý: **bệnh** gì, **chữa** thế nào, **code** ở đâu, và **cái giá** phải trả. Đọc độc lập được, không cần theo thứ tự.

### 11.1. Transaction và `tx`

**Bệnh.** Đặt một đơn phải ghi năm, sáu bảng. Chết giữa chừng thì kho đã trừ mà đơn không có.

**Chữa.** Gói mọi câu ghi vào một transaction: được cả, hoặc không gì cả.

```ts
export function runInTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  return prisma.$transaction(work, TRANSACTION_LIMITS)
}
```

**`tx` là gì?** Là "đường dây" nối tới đúng transaction đang mở. Câu lệnh nào đi qua `tx` thì thuộc transaction đó. Mọi hàm repository đều nhận nó ở tham số cuối:

```ts
await insertAuditLog(entry, tx)    // trong transaction: đơn huỷ thì dòng này cũng mất
await insertAuditLog(entry)        // NGOÀI transaction: ghi luôn, dù phần kia có hỏng
```

Quên truyền `tx` là lỗi rất dễ mắc và khó thấy: chạy thử vẫn đúng, chỉ sai khi có sự cố. Vì vậy những hàm nguy hiểm như `recordAudit` khai `tx` là bắt buộc.

**Cái giá.** Mỗi transaction giữ một kết nối và mọi khoá nó đã lấy. Giữ càng ngắn càng tốt.

**Gặp ở:** mọi thao tác ghi nhiều hơn một bảng.

### 11.2. Khoá dòng, khoá theo tên và deadlock

**Bệnh.** Hai request cùng đọc "khách có 9 địa chỉ", cùng thêm một. Kết quả 11, dù luật là tối đa 10. Transaction không cứu được: cả hai đều chạy trọn vẹn.

**Chữa.** Bắt chúng xếp hàng.

| Khoá gì | Câu lệnh | Dùng khi |
|---|---|---|
| Một dòng | `SELECT … FOR NO KEY UPDATE` | Luật nói về một dòng, hoặc một dòng làm "đại diện" (dòng khách) |
| Mọi dòng của bảng nhỏ | như trên, không có `WHERE` | Luật nói về cả cây danh mục |
| Một cái tên | `pg_advisory_xact_lock(hashtext('…'))` | Luật nói về một nhóm, không dòng nào đại diện được |

**Deadlock** là hai người giữ hai chìa và đợi nhau mãi:

```mermaid
sequenceDiagram
    participant A as Đơn A
    participant B as Đơn B
    A->>A: khoá size 42
    B->>B: khoá size 43
    A->>B: cần size 43, đợi B
    B->>A: cần size 42, đợi A
```

Cách phòng: ai cũng lấy chìa theo **cùng một thứ tự**. Stride có hai quy ước:

- Nhiều size: theo `sku_id` tăng dần (hàm `bySkuId`).
- Nhiều loại: đơn → size → mã giảm giá; đơn → giao dịch.

**Cái giá.** Người sau phải đợi. Không bao giờ giữ khoá trong lúc chờ mạng hay chờ con người.

**Gặp ở:** UC-01, 02, 16, 17, 18, 20, 21, 30, 32, 35, 37.

### 11.3. Khoá bi quan và khoá lạc quan

Hai cách nghĩ về cùng một vấn đề: nhiều người cùng sửa.

| | Bi quan | Lạc quan |
|---|---|---|
| Suy nghĩ | "Chắc sẽ có người chen, khoá trước đã" | "Chắc không ai chen, lúc lưu kiểm lại là được" |
| Cách làm | `FOR NO KEY UPDATE` | So cột `version` |
| Người thứ hai | Đợi, rồi làm tiếp | Bị từ chối, phải tải lại |
| Hợp với | Việc kéo dài vài mili giây, máy tự làm | Việc kéo dài vài phút, con người đang nhìn màn hình |
| Trong Stride | Đặt hàng, ghi nhận tiền | Sửa tồn, sửa sản phẩm, chuyển trạng thái đơn |

**Stride dùng cả hai cùng lúc**, vì chúng lo hai đoạn khác nhau:

```
Tuấn mở màn hình ──────── 5 phút ────────▶ bấm lưu ─ 5 ms ─▶ xong
                 version lo đoạn này              khoá lo đoạn này
```

```ts
const current = await lockSkuStockById(skuId, tx)      // khoá: đoạn 5 ms này không ai chen
…
if (current.version !== input.version) {               // version: 5 phút vừa rồi có ai sửa không?
```

**Cái giá của lạc quan.** Có người phải làm lại. Vì thế lỗi `VERSION_CONFLICT` luôn kèm số hiện tại, để họ làm lại nhanh.

**Gặp ở:** UC-03, 05, 06, 27, 28, 31.

### 11.4. UPDATE có điều kiện

**Bệnh.** Đọc tồn, kiểm trong code, rồi ghi. Giữa ba bước đó có khe hở.

**Chữa.** Kiểm và ghi trong một câu, rồi xem câu đó sửa được mấy dòng.

```ts
const updated = await db.$executeRaw`
  UPDATE skus
  SET stock = stock - ${quantity}, reserved = reserved + ${quantity},
    version = version + 1, updated_at = now()
  WHERE id = ${skuId}::uuid AND stock >= ${quantity}
`
return updated === 1
```

Cùng một mẫu, nhiều việc:

| Việc | Điều kiện nằm trong câu | 0 dòng nghĩa là |
|---|---|---|
| Trừ kho | `stock >= số mua` | Hết hàng |
| Lấy một lượt mã | `used_count < max_uses`, còn hạn, đúng phần trăm | Mã vừa hết hoặc vừa đổi |
| Đánh dấu đã trả tiền | `payment_status = 'UNPAID'` | Đã trả rồi, đừng gửi email nữa |
| Giành việc đối soát | `last_checked_at` đủ cũ | Worker khác đang làm |
| Dùng mã 6 số | `totp_last_step < step` | Mã này dùng rồi |

**So với khoá:** gọn hơn, một câu là xong. Nhưng chỉ hợp khi điều kiện nằm trên chính dòng đang sửa. "Khách có dưới 10 địa chỉ" thì phải đếm nhiều dòng, nên cần khoá.

**Gặp ở:** UC-01, 20, 21, 24, 34, 38, 45.

### 11.5. Idempotency

**Bệnh.** Minh bấm "Đặt hàng", mạng rớt. Đơn đã tạo hay chưa? Bấm lại thì sợ hai đơn, không bấm thì sợ mất đơn.

**Chữa.** Làm cho việc gửi lại trở nên vô hại. Có bốn cách, từ dễ tới khó:

| Cách | Ví dụ | Vì sao an toàn |
|---|---|---|
| Nói kết quả, không nói thay đổi | `PUT /cart/items/{sku}` với `quantity: 2` | Đặt bằng 2 mấy lần vẫn là 2 |
| Lấy số lớn hơn | Gộp giỏ bằng `GREATEST` | Gộp lần hai không đổi gì |
| Khoá nghiệp vụ duy nhất | `UNIQUE (product_id, user_id)` ở đánh giá | Không có dòng thứ hai |
| Mã do người gửi đặt | Header `Idempotency-Key` khi đặt hàng | Server nhớ mã nào đã thành đơn nào |

Phía web, mã sinh **một lần cho cả trang thanh toán**, không phải mỗi lần bấm:

```ts
const [idempotencyKey] = useState(() => crypto.randomUUID())
```

Phía server, `placeOnce`:

```ts
const existing = await findOrderByIdempotencyKey(request.userId, request.idempotencyKey, tx)
if (existing === null) return { id: await create(tx), replayed: false }       // mã mới: tạo đơn
if (existing.requestHash !== requestHash) {                                   // mã cũ, nội dung khác: lỗi
  throw new AppError('IDEMPOTENCY_KEY_REUSED', { … })
}
return { id: existing.id, replayed: true }                                    // mã cũ, nội dung cũ: trả lại đơn cũ
```

`requestHash` là "dấu vân tay" của nội dung. Không có nó thì dùng lại mã cho một giỏ khác sẽ nhận về đơn cũ mà không ai hay.

**Gặp ở:** UC-16, 18, 20, 21, 25, 33, 45.

### 11.6. Outbox

**Bệnh.** Ghi database và gọi một hệ thống khác không thể chung một transaction. Làm việc nào trước cũng có lúc lệch.

**Chữa.** Biến việc thứ hai thành **một dòng trong database**, ghi chung transaction với việc thứ nhất. Một tiến trình khác đọc dòng đó và làm sau.

```ts
await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
```

Điều thật sự nhận được: **"đã có đơn thì chắc chắn sẽ có thư"**, chỉ là chưa biết mấy giây nữa. Cái không nhận được: "đúng một lần". Outbox cho **ít nhất một lần**, nên bên nhận phải chịu được việc trùng ([11.5](#115-idempotency)).

**Vì sao còn cần BullMQ sau outbox?** Outbox giữ cho việc **không mất**. BullMQ lo **làm việc đó cho khéo**: thử lại giãn dần, chạy song song, giới hạn tốc độ, giữ việc hỏng.

**Cái giá.** Thêm một bảng, một vòng lặp, và email trễ khoảng một giây.

**Gặp ở:** UC-11, 14, 20, 21, 25, 32, 34, 37.

### 11.7. Hàng đợi BullMQ, thử lại và hàng lỗi

**Bệnh.** Máy chủ thư chậm, có lúc hỏng. Làm ngay trong request thì khách chịu trận.

**Chữa.** Bỏ việc vào hàng đợi, một tiến trình khác lấy ra làm. BullMQ là thư viện hàng đợi, dữ liệu nằm trong Redis.

```mermaid
stateDiagram-v2
    [*] --> waiting: relay đẩy vào
    waiting --> active: worker lấy
    active --> completed: gửi được
    active --> delayed: hỏng, còn lượt
    delayed --> waiting: hết giờ chờ
    active --> failed: hỏng lần thứ 11
    failed --> waiting: người đẩy lại
```

| Khái niệm | Nghĩa | Ở Stride |
|---|---|---|
| Producer | Bên bỏ việc vào | Vòng `outbox-relay` |
| Consumer | Bên lấy việc ra | `createNotificationWorker` |
| Retry, backoff | Thử lại, càng lúc càng thưa | 11 lần, từ 30 giây, gấp đôi, tổng khoảng 8,5 giờ |
| Jitter | Lệch ngẫu nhiên giờ thử lại | ±25% |
| DLQ (hàng lỗi) | Nơi chứa việc hết lượt | Nhóm `failed`, giữ 30 ngày |
| `jobId` | Mã việc, trùng thì bỏ qua | Mã phiếu outbox |

**Hai kết nối Redis, hai tính nết.** Bên lấy việc phải **kiên nhẫn**: Redis khởi động lại thì chờ rồi làm tiếp. Bên bỏ việc phải **bỏ cuộc nhanh**: relay đang giữ một transaction, đứng chờ Redis là giữ luôn kết nối database.

```ts
if (role === 'producer') return new Redis(url, { enableOfflineQueue: false })
…
return new Redis(url, { maxRetriesPerRequest: null })
```

**Không phải việc nền nào cũng cần hàng đợi.** Huỷ đơn quá hạn, đối soát, dọn dẹp chỉ là vòng lặp `repeatEvery` đọc thẳng database, khai trong một bảng ở `worker.ts` (tên, nhịp, việc). Danh sách việc cần làm đã nằm sẵn trong bảng, thêm hàng đợi là thêm một bản sao phải giữ cho khớp. Và huỷ đơn quá hạn phải chạy được cả khi Redis hỏng ([ADR-0011](adr/0011-outbox-va-hang-doi-bullmq.md)).

**Gặp ở:** UC-25.

### 11.8. Máy trạng thái

**Bệnh.** Đơn đã giao rồi mà có ai đó bấm huỷ. Tin "thất bại" tới sau tin "thành công".

**Chữa.** Viết ra **một bảng** những bước được đi. Không có trong bảng là không được.

```ts
const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, readonly Actor[]>>> = {
  PENDING: { CONFIRMED: ['STAFF'], CANCELLED: ['CUSTOMER', 'STAFF', 'SYSTEM'] },
  CONFIRMED: { SHIPPING: ['STAFF'], CANCELLED: ['STAFF'] },
  SHIPPING: { DELIVERED: ['STAFF'], CANCELLED: ['STAFF'] },
  DELIVERED: {},
  CANCELLED: {},
}
```

Một bảng trả lời được bốn câu: từ đâu, tới đâu, **ai** được làm, và nút nào hiện trên màn hình. Web không chép lại bảng này: API gửi kèm `allowedTransitions` cho từng đơn.

Ba máy trạng thái trong Stride: đơn hàng (ở trên), giao dịch (`nextPaymentStatus`, UC-21), yêu cầu trả hàng (`NEXT`, UC-38).

**Kiểm bảng vẫn chưa đủ.** Phải kiểm **sau khi** khoá dòng, nếu không hai người cùng thấy "đang chờ" rồi mỗi người đi một hướng.

**Gặp ở:** UC-21, 23, 27 → 31, 38.

### 11.9. Hạn chờ, ngắt mạch, đối soát

Ba lớp bảo vệ khi phụ thuộc vào hệ thống của người khác.

| Lớp | Câu hỏi | Ở Stride |
|---|---|---|
| Hạn chờ (timeout) | Họ không trả lời thì tôi đợi bao lâu? | VNPay 10 giây, SMTP 10 tới 30 giây, Redis trong request 0,2 giây |
| Ngắt mạch (circuit breaker) | Họ hỏng liên tục thì có gọi tiếp không? | Hỏng 5 lần thì nghỉ 5 phút |
| Đối soát (reconciliation) | Tin của họ bị mất thì sao? | Mỗi phút tự đi hỏi |

```ts
signal: AbortSignal.timeout(TIMEOUT_MS)
```

**Lời gọi mạng nào cũng phải có hạn.** Không đặt hạn không có nghĩa là "chờ mãi cũng được", mà là "để người khác quyết định khi nào mình chết".

**Hạn đặt theo người đang chờ.** Redis trong request chỉ được 0,2 giây, vì khách đang nhìn màn hình và luôn có cách dự phòng. Worker thì chờ lâu hơn được.

**Gặp ở:** UC-24, 25, 46, 47.

### 11.10. Cache và single-flight

**Bệnh.** Cùng một câu hỏi, cùng một câu trả lời, tính lại hàng nghìn lần.

**Chữa.** Mẫu **cache-aside**: tìm trong cache; không có thì đọc database, cất vào cache, trả lời.

Phần khó luôn là hai câu hỏi:

**1. Khi nào bản sao hết đúng?** Stride dùng số phiên bản trong khoá, kèm hạn sống 30 giây làm lưới dự phòng:

```ts
const key = `catalog:${version}:${path}`
…
invalidate: () =>
  attempt(async () => void (await (await connection.get()).incr(VERSION_KEY)), undefined),
```

Một lệnh `INCR` làm hàng trăm bản cũ thành vô chủ. Không phải đi tìm xem đổi giá đôi này thì ảnh hưởng tới những trang nào.

**2. Bản sao vừa hết hạn, 200 người cùng hỏi thì sao?** Kỹ thuật **single-flight**: một người đi lấy, còn lại chờ chung. Nó xuất hiện ba lần, ba nơi khác nhau:

| Nơi | Cách làm |
|---|---|
| API | `Map` giữ Promise đang đọc (`reading`) |
| Nginx | `proxy_cache_lock on` |
| Trình duyệt | `refreshing ??= …` khi xin token mới |

**Cái gì không được cache?** Thứ mỗi người thấy một khác. Mặc định mọi câu trả lời API mang `private, no-store`; chỉ route danh mục mở ra. Cache nhầm giỏ hàng là đưa giỏ của người này cho người kia.

**Gặp ở:** UC-07, 08, 09, 44, 47.

### 11.11. Giới hạn số lần gọi

**Bệnh.** Dò mật khẩu, dò mã giảm giá, một máy gọi dồn làm chậm mọi người.

**Chữa.** Đếm theo khoá trong một khoảng thời gian; quá thì trả `429` kèm `Retry-After`.

Chọn **khoá đếm** mới là phần khó:

- Theo IP: cả văn phòng dùng chung một IP thì chịu chung.
- Theo tài khoản: kẻ xấu cố tình gõ sai để khoá người khác.
- IPv6: một thuê bao có cả một dải địa chỉ, nên Stride gộp theo dải `/64`.

Mọi luật nằm trong một bảng `RATE_LIMITS` (`shared/models/rate-limit.ts`): mỗi hành động một tiền tố khoá, một trần, một khoảng thời gian.

Vì vậy đăng nhập kết hợp ba khoá ([UC-46](#uc-46-giới-hạn-số-lần-gọi)).

**Gặp ở:** UC-11, 12, 14, 19, 22, 45, 46.

### 11.12. Xếp hàng có trần

**Bệnh.** 1.000 người cùng làm một việc nặng. Cho vào hết thì ai cũng chậm, kể cả người không liên quan.

**Chữa.** Chỉ cho `max` việc chạy cùng lúc, còn lại đứng chờ; hàng chờ quá dài thì từ chối sớm. Cả kỹ thuật nằm trong vài dòng, `shared/infra/limiter.ts`:

```ts
if (active < max) active++                                                 // ① còn chỗ: vào
else if (waiting.length < maxWaiting)
  await new Promise<void>((resolve) => waiting.push(resolve))              // ② hết chỗ: xếp hàng
else {
  throw new AppError('SERVICE_UNAVAILABLE', { … })                         // ③ hàng quá dài: 503
}
try {
  return await work()
} finally {
  const next = waiting.shift()
  if (next) next()                                                         // ④ gọi người kế tiếp
  else active--
}
```

- ② Tạo một lời hứa chưa hoàn thành và cất "nút bấm" của nó vào hàng. `await` đứng yên tới khi có người bấm. Đứng chờ kiểu này gần như không tốn gì: không giữ kết nối, không tốn CPU.
- ④ Người xong việc trao chỗ thẳng cho người đứng đầu hàng.

**Khác gì giới hạn số lần gọi?** Bài [11.11](#1111-giới-hạn-số-lần-gọi) đếm "bao nhiêu lần **mỗi phút**". Bài này đếm "bao nhiêu việc **đang chạy**".

**Nhiều bản API thì sao?** `createSharedLimiter` đếm chung qua một tập hợp có thứ tự trong Redis. Mỗi chỗ có hạn 30 giây, để tiến trình chết giữa chừng không giữ chỗ mãi.

**Gặp ở:** UC-11, 12 (băm mật khẩu), UC-45 (mở bán).

### 11.13. N+1

**Bệnh.** Hiện 20 tài khoản, mỗi người kèm số đơn. Code tự nhiên nhất là:

```
1 câu   lấy 20 tài khoản
20 câu  mỗi người một câu đếm đơn
```

Đó là 1 + N câu. Máy dev có 20 dòng thì không thấy gì. Mỗi câu 2 ms thì 20 câu là 40 ms, và danh sách 100 dòng là 200 ms, chỉ vì đi lại nhiều lần.

**Chữa.** Gom mã lại, hỏi **một câu**, rồi ghép trong bộ nhớ bằng `Map`:

```ts
where: { userId: { in: rows.map((row) => row.id) } },
```

Tổng cộng 2 câu, dù có 20 hay 100 dòng.

**Nhận ra bằng cách nào?** Thấy `await` gọi database bên trong vòng `for` hoặc `.map` là phải dừng lại hỏi. Có lúc nó đúng: trừ kho từng size phải đi lần lượt, vì thứ tự khoá quan trọng hơn vài mili giây.

**Gặp ở:** UC-10 (giỏ tạm hỏi mọi size một lần), UC-41.

### 11.14. Index

**Bệnh.** Tìm một đơn trong một triệu đơn. Không có index, database đọc từ đầu tới cuối.

**Chữa.** Index giống mục lục cuối sách: xếp sẵn theo một cột, tra rồi nhảy thẳng tới trang.

| Loại | Ví dụ | Hợp với |
|---|---|---|
| Thường (B-tree) | `orders (status, created_at DESC)` | So bằng, so khoảng, sắp xếp |
| Một phần | `outbox_events (created_at) WHERE dispatched_at IS NULL` | Chỉ quan tâm vài dòng trong bảng lớn |
| Kèm cột | `orders (delivered_at) INCLUDE (subtotal, discount)` | Trả lời ngay từ index, khỏi mở bảng |
| GIN trigram | `colorways USING GIN (search_text gin_trgm_ops)` | `LIKE '%chữ%'` |
| Duy nhất | `UNIQUE (user_id, idempotency_key)` | Vừa tìm nhanh, vừa là luật |

**Cái giá.** Mỗi lần ghi phải cập nhật thêm index. Index không ai dùng là gánh nặng thuần.

**Index không phải lúc nào cũng cứu được.** Câu đếm "bao nhiêu sản phẩm mỗi màu" phải đọc gần hết bảng, có mục lục cũng thế. Lúc đo tải lần đầu, thêm index làm danh sách đơn nhanh từ 66 xuống 0,1 ms, nhưng điểm gãy của cả hệ thống **không đổi**, vì chỗ nghẽn nằm ở chính câu đếm kia.

**Một cái bẫy đã gặp:** index một phần `WHERE status = 'SUCCEEDED'` không được dùng khi Prisma gửi trạng thái như tham số, vì PostgreSQL không biết trước giá trị. Viết thẳng hằng số trong SQL thì được.

**Gặp ở:** UC-07, 08, 25, 26, 32, 39.

### 11.15. Phân trang: OFFSET và keyset

| | OFFSET | Keyset |
|---|---|---|
| Nói với database | "Bỏ qua 200 dòng, lấy 20 dòng" | "Lấy 20 dòng đứng sau đơn X" |
| Trang sâu | Chậm dần, vì phải đếm qua các dòng bỏ | Nhanh như nhau |
| Nhảy tới trang 7 | Được | Không, chỉ có Trước và Sau |
| Có dòng mới chen vào đầu | Có thể thấy lặp một dòng | Không lặp |

**Đo trên một triệu đơn**, 20 dòng mỗi trang:

| | OFFSET | Keyset |
|---|---|---|
| Trang 1 | 0,7 ms | như nhau |
| Trang 1.000 | 8 ms | 1,5 ms |
| Trang 10.000 | 101 ms | không đo |
| Câu đếm tổng, chạy ở mọi trang | 64 tới 110 ms | không giúp gì |

**Quyết định:** các danh sách trên màn hình dùng OFFSET. Không ai lật tới trang 1.000, còn số trang thì có ích, và phần tốn nhất là câu đếm chứ không phải OFFSET.

```ts
return { skip: (page - 1) * limit, take: limit }
```

**Riêng xuất CSV thì dùng keyset**, vì nó thật sự đi tới cuối bảng ([UC-40](#uc-40-xuất-csv)). Cùng một kỹ thuật, chỗ này không đáng, chỗ kia đáng.

Dù dùng cách nào, thứ tự sắp phải **kết thúc bằng một cột duy nhất** (`id`), nếu không sẽ có dòng lặp và dòng mất.

**Gặp ở:** UC-07, 26, 27, 40, 41, 42.

### 11.16. `Map`: tra nhanh trong bộ nhớ

`Map` là cuốn sổ tra: đưa khoá, nhận giá trị ngay, không phải dò từ đầu.

```ts
const skus = new Map(rows.map((sku) => [sku.id, sku]))   // xếp vào sổ một lần
skus.get('abc')                                          // tra ngay
```

Dùng mảng và `find` thì mỗi lần tra phải dò cả mảng. 20 món dò trong 20 món là 400 bước; `Map` chỉ mất 20 + 20.

| Dùng để | Ở đâu |
|---|---|
| Ghép hai danh sách theo mã | Giỏ tạm với size, tài khoản với số đơn |
| Dựng cây từ danh sách phẳng trong hai lượt | `buildCategoryTree` |
| Nhớ việc đang làm dở | `reading` của cache |
| Đếm dự phòng khi Redis hỏng | `createMemoryCounter` |

**Cái bẫy.** `Map` sống trong bộ nhớ của **một tiến trình**: khởi động lại là mất, hai bản API không thấy của nhau. Và nếu chỉ thêm mà không xoá thì bộ nhớ phình mãi, nên bộ đếm dự phòng có trần 10.000 khoá.

**Gặp ở:** UC-02, 10, 37, 41, 46, 47.

### 11.17. Băm, mã hoá, ký

Ba từ hay bị dùng lẫn, mỗi từ một việc:

| | Lấy lại được bản gốc? | Trả lời câu hỏi | Ở Stride |
|---|---|---|---|
| **Băm** | Không | "Có đúng là cái này không?" | Mật khẩu, refresh token, token trong email |
| **Mã hoá** | Được, nếu có chìa | "Giấu, nhưng sau này cần đọc" | Khoá bí mật của mã 6 số (AES-256-GCM) |
| **Ký** | Không giấu gì | "Ai viết, có bị sửa không?" | Access token (HS256), VNPay (HMAC-SHA512), link tải ảnh |

**Vì sao mật khẩu băm chậm còn token băm nhanh?** Mật khẩu do người đặt, dễ đoán, nên phải làm cho mỗi lần đoán thật tốn (argon2id). Token là 256 bit ngẫu nhiên, không ai đoán nổi, nên SHA-256 là đủ.

**Hai chi tiết nhỏ mà quan trọng**

- So chữ ký bằng `timingSafeEqual`, để thời gian trả lời không tiết lộ sai ở đâu.
- Email lạ cũng tốn một lần băm giả (`getDummyHash`), để thời gian trả lời không tiết lộ email nào có tài khoản.

**Gặp ở:** UC-01, 04, 11 → 15, 21.

### 11.18. Giao diện cho hệ thống ngoài

**Bệnh.** Chữ `vnp_` rải khắp code đặt hàng. Đổi sang cổng khác là sửa khắp nơi, và chạy test là phải gọi VNPay thật.

**Chữa.** Stride tự nói ra mình cần gì, bằng ngôn ngữ của mình:

```ts
export interface PaymentGateway {
  checkoutUrl(request: CheckoutRequest): string
  isAvailable(now: Date): boolean
  lookup(request: LookupRequest): Promise<LookupAnswer>
}
```

VNPay là **một** cách đáp ứng (`createVnpayGateway`). Phần nghiệp vụ chỉ biết `PaymentGateway`.

```mermaid
flowchart LR
    O[module order<br/>luật của Stride] --> G{{PaymentGateway}}
    G --- V[createVnpayGateway]
    G --- T[cổng giả trong test]
```

Cách truyền vào cũng đơn giản: tham số có giá trị mặc định. Chạy thật dùng bản thật, test truyền bản giả.

```ts
gateway: PaymentGateway = paymentGateway,
```

Cùng mẫu đó: `sendEventEmail(event, send = sendMail)`, `relayOutbox(now, publish = enqueueEvents)`.

**Cái giá.** Thêm một lớp phải đọc qua. Chỉ làm cho thứ **nằm ngoài tầm kiểm soát** (cổng thanh toán, thư), không làm cho mọi hàm.

**Gặp ở:** UC-21, 24, 25.

### 11.19. Thời gian là tham số

**Bệnh.** "Đơn quá 15 phút thì huỷ". Test chẳng lẽ ngồi đợi 15 phút?

**Chữa.** Hàm không tự hỏi đồng hồ. Ai gọi thì đưa giờ vào.

```ts
export function canRetryPayment(order: PayableOrder, now: Date, ttlMs: number): boolean {
  const inTime = now.getTime() < order.createdAt.getTime() + ttlMs
  return order.status === 'PENDING' && awaitsPayment(order) && inTime
}
```

Test chỉ cần truyền `now` là 14 phút 59 giây, rồi 15 phút 01 giây. `new Date()` hầu như chỉ được gọi ở rìa ngoài: controller và việc nền.

**Ngày của Việt Nam.** Máy chủ chạy giờ UTC. Đơn lúc 23:30 ngày 22 ở Việt Nam là 16:30 UTC cùng ngày, nhưng đơn lúc 01:00 ngày 23 lại là 18:00 UTC ngày **22**. Mọi phép "theo ngày" (doanh thu, lọc đơn, mã đơn) đều đi qua các hàm trong `shared/models/vietnam-day.ts`.

**Gặp ở:** UC-19, 22, 23, 37, 39, 43, 44.

### 11.20. Kiểm dữ liệu ở biên

**Bệnh.** Khách gửi `quantity: "abc"`, hoặc một chuỗi chứa ký tự mà PostgreSQL không lưu được. Để lọt vào trong thì thành lỗi `500`, và người trực tưởng máy hỏng.

**Chữa.** Kiểm một lần ở cửa, bằng Zod. Qua cửa rồi thì bên trong tin được.

```ts
const input = parseInput(placeOrderSchema, req.body)
```

Bốn lớp kiểm, mỗi lớp một câu hỏi:

| Lớp | Câu hỏi | Ví dụ |
|---|---|---|
| Trình duyệt | Khách có gõ nhầm không? | Báo lỗi ngay, đỡ một lượt gửi. **Không tính là bảo vệ** |
| Controller (Zod) | Đúng hình dạng không? | `quantity` là số nguyên |
| Service | Có được phép không? | Còn hàng, còn hạn, đủ quyền |
| Database | Dữ liệu có vô lý không? | `CHECK (stock >= 0)` |

**Vì sao cần cả lớp cuối?** Code có lỗi, có người chạy SQL tay, có script chuyển dữ liệu. Database là nơi duy nhất mọi con đường đều đi qua.

**Nguyên tắc về mã lỗi:** lỗi của người gửi là `4xx`, lỗi của mình là `5xx`. Lẫn lộn thì cảnh báo kêu vì khách gõ sai, và mọi người dần quen tắt cảnh báo.

**Gặp ở:** mọi endpoint.

---

## 12. Rút lại

### 12.1. Mỗi kỹ thuật chữa một bệnh

| Bệnh | Thuốc | Gặp ở |
|---|---|---|
| Hai người tranh một món | UPDATE có điều kiện | UC-20, 45 |
| Đếm rồi mới ghi | Khoá user | UC-16, 17, 18, 33 |
| Hỏng giữa chừng | Transaction | UC-20 |
| Deadlock | Khoá theo một thứ tự | UC-20, 31 |
| Người dùng nhìn dữ liệu cũ | `version` | UC-03, 05, 27 |
| Gửi lại | Idempotency-Key, đặt số lượng, `GREATEST`, `jobId` | UC-16, 18, 20, 25 |
| Ghi hai nơi | Outbox | UC-25 |
| Tin nhắn trùng, trễ | Máy trạng thái chỉ đi một chiều | UC-21 |
| Tin nhắn mất | Đối soát | UC-24 |
| Hệ thống ngoài chết | Hạn chờ, ngắt mạch, thử lại giãn dần | UC-24, 25 |
| Đọc quá nhiều | Cache có phiên bản | UC-47 |
| Quá tải | Xếp hàng, từ chối sớm | UC-11, 45 |

### 12.2. Câu chuyện tối ưu

Một luật: **đo trước, tìm đúng chỗ nghẽn, thêm đúng một thứ, đo lại.** Số trên máy dev chỉ để so trước và sau; số trên VPS (2 vCPU, 4 GB) mới là sức thật.

| Bước | Làm gì | Kết quả | Bài học |
|---|---|---|---|
| Mốc gốc | 200.000 đơn, tăng tải tới khi hỏng | Gãy ở 120 người, ~270 request/giây | Không đoán, xem `pg_stat_statements` |
| Index | Theo câu chậm | Danh sách đơn 66 → 0,1 ms; điểm gãy **không đổi** | Index vô ích khi phải đọc gần hết |
| Gộp truy vấn | 8 câu đếm thành 1 | 70 → 86 request/giây | `Promise.all` không miễn phí: mỗi câu một kết nối |
| Cache Redis | Danh mục | 200 người, 540 request/giây, p95 1.305 → 195 ms | Gỡ một chỗ nghẽn thì chỗ kế lộ ra |
| Hai bản API | Thử trên 2 nhân, hai lần | Lần đầu p95 195 → 639 ms. Đo lại 2026-12-30 với bộ tải khác: hơn 10–15%. Vẫn giữ một bản | Thêm tiến trình không thêm CPU; kết quả phụ thuộc bộ tải, nên phải ghi rõ đo bằng gì |
| Mở bán | Giới hạn 5 lượt mua cùng lúc | Người xem p99 4–6 s → 0,6–1,4 s | Xếp hàng ở cửa rẻ hơn chen bên trong |
| Đo VPS | Máy thật | 464 request/giây; lộ lỗi Nginx hết file descriptor | Đo trên đúng máy sẽ chạy |
| 1 triệu đơn | `delivered_at`, bảng doanh số ngày, index một phần | 180 ngày: 116 → 8 ms | Tính sẵn thứ không đổi |
| Nginx giữ 2 giây | Cache trước API | 1.032 → 14.718 request/giây | Rẻ nhất là không tới API |
| Giới hạn băm mật khẩu | Hàng chờ | Người xem p95 6,4 → 0,1–1 s khi đăng nhập dồn | Quá tải thì phải chọn hi sinh gì |
| Gửi thư song song | 5 cùng lúc | 200 thư: 138 → 25 giây | |
| Deploy không gián đoạn API | Bật mới rồi tắt cũ | Lỗi 502: 34–431 → 0 | |

**Đo rồi không làm:** phân trang keyset cho các danh sách trên màn hình (nhanh hơn vài ms nhưng mất số trang), chia bảng nhật ký theo tháng, PgBouncer. Kỹ thuật nổi tiếng không tự có lợi cho bài toán của mình. Chi tiết ở [11. Nhật ký hiệu năng](11-nhat-ky-hieu-nang.md).

### 12.3. Lỗi đáng nhớ

Một đợt rà soát tìm ra 104 lỗi (3 nặng), đã sửa hết.

| Lỗi | Bài học |
|---|---|
| Lấy link thanh toán gọi vào địa chỉ IPN: chữ ký đúng, thiếu mã kết quả, bị ghi "thất bại", IPN thật tới sau bị bỏ | Chữ ký đúng không có nghĩa là đúng loại thông điệp. Thiếu dữ liệu không phải một kết quả |
| Mã `07` (đã trừ tiền) bị ghi thất bại | Kết quả từ ngoài không chỉ có đúng và sai |
| Gõ "500.000" lưu thành 500 | Định dạng số theo vùng là chuyện của tiền |
| Đơn COD không có trần, hút cạn kho được | Thứ gì giữ tài nguyên miễn phí đều cần trần |
| Hai quản trị hạ quyền nhau, không còn ai | Khoá một dòng không giữ được luật về nhiều dòng |
| Redis chết lúc khởi động làm worker treo | Hỏi cho từng phụ thuộc: nó chết, chậm, trả rác thì sao |
| Ký tự `NUL`, số quá lớn thành lỗi 500 | Kiểm ở biên: lỗi của người gửi phải là 4xx |
| 30 lỗi 500 lúc mở bán, chỉ trên VPS | Máy dev không giống máy thật |

### 12.4. Chỗ còn yếu

- VPS chưa gọi được VNPay: hỏi cổng trước khi huỷ, đối soát và so sổ cuối ngày đã có nhưng mới chạy được ở máy dev. Hoàn tiền vẫn làm tay ở cổng.
- Deploy còn gián đoạn 1–2 giây khi Nginx được tạo lại.
- Tìm kiếm chưa nhận ra hai chữ cái bị đảo ("striekr") và chưa hiểu nghĩa: từ đồng nghĩa phải tự thêm.
- Giám sát từ ngoài VPS: đường `/readyz` đã mở, còn chờ cài dịch vụ gọi vào.
- Trang danh sách có lúc hiện ảnh chính chậm hơn 2,5 giây: ô màu nhỏ đang tải ảnh cỡ lớn.
- Một VPS là một điểm hỏng duy nhất.

### 12.5. Tự kiểm tra

Trả lời được mười hai câu này là nắm được phần khó.

1. Bỏ `AND stock >= qty` khỏi câu UPDATE, thay bằng `if` trong code, hỏng thế nào?
2. Vì sao tra Idempotency-Key phải đứng trước kiểm giỏ rỗng?
3. Khoá dòng và cột `version` khác nhau ở đâu?
4. Vì sao trang VNPay quay về không được đổi trạng thái đơn?
5. Hai IPN giống nhau cùng lúc: cái gì ngăn email thứ hai?
6. Vì sao không gọi máy chủ thư ngay trong request đặt hàng?
7. Đọc số phiên bản cache **sau** khi đọc database thì lỗi xảy ra theo trình tự nào?
8. Thấy refresh token cũ, vì sao huỷ cả family thay vì chỉ từ chối?
9. Vì sao giỏ không giữ hàng mà đơn chưa trả lại giữ?
10. Vì sao giới hạn số lượt mua cùng lúc lại làm mọi người nhanh hơn?
11. Vì sao `/readyz` phải nhớ cả câu trả lời hỏng?
12. Hỏi "đã bật hai lớp chưa" ngoài khoá thì ai bị hại?

<details>
<summary>Đáp án ngắn</summary>

1. Hai request cùng đọc "còn 1", cả hai qua `if`, bán hai đôi.
2. Sau lần đặt đầu giỏ đã rỗng, lần gửi lại sẽ báo `CART_EMPTY` thay vì trả đơn.
3. Khoá lo hai transaction chạy cùng lúc; `version` lo người quyết định dựa trên màn hình cũ.
4. URL đó đi qua trình duyệt, khách sửa được.
5. Khoá đơn và giao dịch, rồi `nextPaymentStatus`: lần sau thấy đã ghi nên dừng.
6. Không chung transaction: hoặc mất thư, hoặc gửi thư cho đơn không tồn tại; và khách phải chờ máy chủ thư.
7. Đọc dữ liệu cũ → nhân viên sửa, tăng phiên bản → đọc phiên bản mới → cất dữ liệu cũ dưới phiên bản mới.
8. Không biết bên nào là chủ thật; bên kia có thể đang giữ token mới nhất.
9. Bỏ giỏ không tốn gì nên bị lạm dụng được; đơn là cam kết, có hạn 15 phút và trần số đơn.
10. Ít việc chạy cùng lúc thì không giành nhau kết nối; người chờ nằm trong bộ nhớ, rẻ.
11. Lúc database yếu là lúc không được hỏi dồn; không nhớ thì mỗi lần gọi là một câu hỏi nữa.
12. Chính chủ: tab khác vừa bật xong thì khoá bị ghi đè, điện thoại sinh mã sai và không đăng nhập được.

</details>
