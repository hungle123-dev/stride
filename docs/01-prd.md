# PRD: Stride, cửa hàng đồ thể thao trực tuyến, bản 1

| Trạng thái | Phiên bản | Người viết | Người duyệt | Cập nhật |
|---|---|---|---|---|
| Đã duyệt | 0.5 | Hung Le | Hung Le | 2026-12-30 |

> Tài liệu này trả lời **làm gì, cho ai, để làm gì**. Nó không nói công nghệ: phần đó ở [03. Kiến trúc](03-architecture.md) và [ADR](adr/). Yêu cầu chính xác tới từng câu ở [02. SRS](02-srs.md).

## 0. Tóm tắt

Stride là thương hiệu đồ thể thao (giày, quần áo, phụ kiện) bán trực tiếp cho khách tại Việt Nam qua website của chính mình. Bản 1 cho khách tìm sản phẩm theo giới tính, loại, môn thể thao, size, màu và giá; đặt hàng trả khi nhận (COD) hoặc qua VNPay; theo dõi, huỷ, trả hàng và đánh giá. Nhân viên quản lý sản phẩm, tồn kho, đơn và báo cáo trên trang quản trị. Thành công là: khách đặt được hàng trong ≤ 3 phút, và **không bao giờ bán quá số hàng đang có**.

## 1. Bối cảnh và vấn đề

Đây là dự án học tập và portfolio. "Khách hàng" là giả định, nhưng các vấn đề dưới đây là vấn đề thật của mọi cửa hàng thời trang thể thao:

- **Sản phẩm có nhiều biến thể.** Một mẫu giày có 3–6 phối màu, mỗi phối màu 10–15 size. Khách cần biết ngay size mình mặc còn hàng không. Nếu chỉ thấy "hết hàng" ở bước thanh toán, khách sẽ bỏ đi.
- **Nhiều người cùng mua món cuối cùng.** Nếu hệ thống trừ kho không đúng, hai người cùng đặt được đôi giày cuối. Cửa hàng phải gọi điện xin lỗi một người. Đây là lỗi làm mất uy tín nhanh nhất.
- **Tìm kiếm khó.** Danh mục có hàng trăm sản phẩm. Khách tìm theo nhiều chiều cùng lúc ("giày chạy bộ nam, size 42, màu đen, dưới 3 triệu").
- **Vận hành thủ công.** Nếu đơn hàng nằm trong tin nhắn và bảng tính, nhân viên không biết đơn nào đang ở bước nào, huỷ đơn thì quên trả hàng về kho.

## 2. Mục tiêu và chỉ số

| Loại | Chỉ số | Mục tiêu bản 1 | Đo bằng |
|---|---|---|---|
| Mục tiêu | Thời gian từ trang sản phẩm tới đặt hàng xong (trung vị, khách đã đăng nhập) | ≤ 3 phút | Thử với 5 người dùng; log thời điểm |
| Mục tiêu | Tỉ lệ khách lọc ra ≥ 1 sản phẩm phù hợp trong ≤ 3 lần lọc | ≥ 80% | Thử với 5 người dùng |
| Mục tiêu | Thời gian nhân viên xử lý một đơn (xác nhận → đang giao) | ≤ 30 giây | Thử trên trang quản trị |
| Rào chắn | Số SKU có tồn kho âm, hoặc số đơn vượt tồn kho | **0** | Ràng buộc DB; test đồng thời ([07](07-test-plan.md)) |
| Rào chắn | Số đơn trùng do bấm "Đặt hàng" nhiều lần hoặc mạng gửi lại | **0** | Test idempotency |
| Rào chắn | Đơn bị huỷ mà hàng không được trả về kho | **0** | Test máy trạng thái đơn |

## 3. Ngoài phạm vi

| Không làm | Lý do |
|---|---|
| Sàn nhiều người bán | Gấp đôi khối lượng (tách đơn, hoa hồng, trả tiền người bán) |
| Cổng thanh toán khác VNPay (MoMo, thẻ quốc tế) | Một cổng là đủ để học webhook, idempotency, đối soát |
| Hoàn tiền tự động qua cổng | Nhân viên hoàn tay rồi ghi nhận; hoãn vì máy chủ chưa gọi được VNPay ([08](08-operations.md)) |
| Mua không cần tài khoản | Đơn, trả hàng, đánh giá đều gắn với tài khoản |
| Đổi size, đổi món | Trả hàng hoàn tiền rồi đặt lại |
| Tích hợp API hãng vận chuyển | Nhân viên nhập mã vận đơn, khách bấm link tra cứu |
| Ứng dụng di động, đa ngôn ngữ, đa tiền tệ | Web responsive là đủ; chỉ tiếng Việt và VND |
| Tự thiết kế giày | Phức tạp, ít giá trị học backend |

## 4. Người dùng

- **Minh** (khách, 24 tuổi, chạy bộ cuối tuần). Mua trên điện thoại, biết mình đi size 42. Muốn lọc nhanh "giày chạy, nam, size 42". Ghét nhất là chọn xong mới biết hết size.
- **Hà** (khách, 30 tuổi, tập gym). Mua quần áo tập trên laptop vào buổi tối, so sánh nhiều phối màu, quan tâm giá sale.
- **Tuấn** (nhân viên vận hành). Mỗi sáng xem đơn mới, xác nhận, đóng gói, chuyển sang "đang giao". Nhập hàng mới và điều chỉnh tồn kho khi kiểm kho.

## 5. Hành trình

**Khách:** duyệt, tìm, lọc → xem chi tiết, chọn phối màu và size → bỏ giỏ (chưa cần đăng nhập) → đăng nhập → chọn địa chỉ, cách giao, mã giảm giá → đặt hàng (COD hoặc VNPay) → theo dõi, huỷ, trả hàng, đánh giá.

**Nhân viên:** quản lý danh mục, sản phẩm, ảnh, tồn kho, mã giảm giá, đợt mở bán → xử lý đơn và yêu cầu trả hàng → ghi nhận hoàn tiền → xem tổng quan, xuất CSV, tra nhật ký.

## 6. Yêu cầu chức năng

Ưu tiên: **P0** = không có thì không ra mắt; **P1** = nên có trong bản 1, có thể lùi.

| ID | User story | Ưu tiên | Đặc tả |
|---|---|---|---|
| US-01 | Là khách, tôi muốn duyệt sản phẩm theo giới tính, loại và môn thể thao qua menu, để tới đúng nhóm hàng mình cần | P0 | FR-CAT-01, 02 |
| US-02 | Là khách, tôi muốn lọc theo size, màu, khoảng giá, hàng sale và sắp xếp kết quả, để thu hẹp lựa chọn nhanh | P0 | FR-CAT-03 → 05 |
| US-03 | Là khách, tôi muốn tìm sản phẩm theo tên, để không phải duyệt menu | P0 | FR-CAT-06 |
| US-04 | Là khách, tôi muốn xem chi tiết sản phẩm, đổi phối màu và thấy size nào còn hàng, để chọn đúng món | P0 | FR-CAT-07 → 09 |
| US-05 | Là khách, tôi muốn đăng ký, đăng nhập và giữ đăng nhập trên thiết bị của mình, để không phải nhập lại thông tin | P0 | FR-AUTH-01 → 05 |
| US-06 | Là khách, tôi muốn thêm, sửa số lượng, xoá sản phẩm trong giỏ, để chuẩn bị đơn hàng | P0 | FR-CART-01 → 05 |
| US-07 | Là khách, tôi muốn đặt hàng COD với địa chỉ giao hàng, để nhận hàng tại nhà | P0 | FR-ORD-01 → 07 |
| US-08 | Là khách, tôi muốn xem lịch sử và trạng thái đơn, và huỷ đơn khi còn chờ xác nhận | P0 | FR-ORD-08 → 10 |
| US-09 | Là nhân viên, tôi muốn quản lý sản phẩm, phối màu, ảnh, size và tồn kho, để danh mục luôn đúng | P0 | FR-ADM-01 → 04 |
| US-10 | Là nhân viên, tôi muốn xem đơn theo trạng thái và chuyển trạng thái, để xử lý đơn hằng ngày | P0 | FR-ADM-05 → 07 |
| US-11 | Là khách, tôi muốn lưu nhiều địa chỉ và chọn địa chỉ mặc định, để đặt hàng nhanh hơn | P1 | FR-AUTH-06 |
| US-12 | Là khách chưa đăng nhập, tôi muốn thêm hàng vào giỏ, và giỏ được giữ lại khi tôi đăng nhập | P1 | FR-CART-06 |
| US-13 | Là khách, tôi muốn thanh toán online khi đặt hàng, để không phải trả tiền mặt lúc nhận | P0 | FR-PAY-01 → 07 |
| US-14 | Là khách, tôi muốn nhận email khi đặt hàng và mỗi khi đơn đổi trạng thái, để biết đơn đang ở đâu mà không phải mở web | P0 | FR-NTF-01 → 04 |
| US-15 | Là khách, tôi muốn lưu sản phẩm vào danh sách yêu thích, để quay lại mua sau | P0 | FR-FAV-01 → 03 |
| US-16 | Là khách đã nhận hàng, tôi muốn chấm sao và viết nhận xét cho sản phẩm; là khách đang xem, tôi muốn đọc nhận xét của người đã mua | P0 | FR-REV-01 → 05 |
| US-17 | Là quản trị, tôi muốn phân quyền nhân viên, quản lý tài khoản, danh mục và ảnh, xem nhật ký và xuất số liệu, để nhiều người cùng vận hành cửa hàng | P0 | FR-ADM-12 → 17 |
| US-18 | Là khách đã nhận hàng, tôi muốn gửi yêu cầu đổi trả và theo dõi nó, để lấy lại tiền khi hàng không hợp | P0 | FR-RET-01, 02 |
| US-19 | Là khách, tôi muốn mua đôi số lượng ít ở đợt mở bán đúng giờ, mỗi người một đôi, để ai cũng có cơ hội như nhau | P1 | FR-DROP-01 → 04 |
| US-20 | Là khách, tôi muốn được báo khi size đã hết có hàng lại, để không phải vào xem liên tục | P1 | FR-NTF-05 |

## 7. Yêu cầu phi chức năng

Chi tiết và cách đo ở [02. SRS, mục 5](02-srs.md#5-yêu-cầu-phi-chức-năng).

| ID | Yêu cầu (tóm tắt) | Kiểm chứng ở |
|---|---|---|
| NFR-01 | Trang danh sách: API p95 ≤ 300 ms với 2.000 phối màu và 25.000 SKU | Đo trên VPS ([11](11-nhat-ky-hieu-nang.md)) |
| NFR-02 | Không bao giờ bán quá tồn kho, kể cả 50 người đặt cùng lúc món cuối cùng | M3 (test đồng thời) |
| NFR-03 | Một yêu cầu đặt hàng gửi lại nhiều lần chỉ tạo tối đa một đơn | M3 |
| NFR-04 | Mật khẩu băm bằng thuật toán chuyên dụng; không có lỗ hổng mức cao trong OWASP Top 10 | M2, M6 |
| NFR-05 | Dùng tốt trên màn hình từ 360 px; đạt WCAG 2.1 AA ở các luồng chính | M4 |
| NFR-06 | Phần nghiệp vụ (`services`, `repositories`, `models`) có coverage ≥ 80%; mỗi quyết định lớn có ADR | CI |

## 8. Ràng buộc và phụ thuộc

- Dự án một người làm, theo các giai đoạn của bộ bài `LearningSE/Lessons`.
- Chi phí hạ tầng gần bằng 0: máy dev chạy mọi thứ bằng Docker. Production là một VPS, domain và Cloudflare có sẵn của chủ dự án; dịch vụ ngoài dùng gói miễn phí (Resend, Cloudflare R2, GHCR).
- Ảnh sản phẩm lấy từ nguồn miễn phí bản quyền (Unsplash, Pexels) hoặc ảnh tự tạo. **Không dùng tên, logo, ảnh của thương hiệu khác.**
- Chỉ tiếng Việt và VND.

## 9. Giả định

- A1. Danh mục có khoảng 200 sản phẩm, 600 phối màu, 8.000 SKU ở bản 1; tối đa gấp 3 lần sau một năm. (Dùng để chọn cách tìm kiếm và đặt index.)
- A2. Khách mua trên điện thoại khoảng 70%.
- A3. Mỗi khách mua tối đa 5 cái cùng một SKU trong một đơn là đủ. Giới hạn này cũng hạn chế gom hàng.
- A4. Giao tiêu chuẩn miễn phí; giao nhanh 40.000₫ (đổi 2026-12-24, trước đó là 30.000₫, miễn phí từ 2.000.000₫).

## 10. Câu hỏi đã chốt

| # | Câu hỏi | Chốt |
|---|---|---|
| Q1 | Trừ tồn kho lúc đặt hay lúc xác nhận? | Lúc đặt (BR-04): khách cần biết chắc đã mua được |
| Q2 | Khách được huỷ đơn ở trạng thái nào? | Chỉ khi còn Chờ xác nhận (BR-08) |
| Q4 | Tìm kiếm bằng gì? | Hiểu câu gõ bằng một bảng từ, so với cột `search_text` đã bỏ dấu, gõ sai một chữ vẫn nhận ra (`levenshtein`), khớp tên xếp trước ([04](04-database.md)) |
| Q5 | Có giỏ hàng khi chưa đăng nhập không? | Có; gộp vào tài khoản khi đăng nhập |
| Q6 | Lọc `gender=MEN` có gồm Unisex không? | Không: lọc đúng giá trị, khách chọn thêm Unisex |

## 11. Rủi ro

| Rủi ro | Khả năng | Ảnh hưởng | Cách giảm |
|---|---|---|---|
| Bán quá tồn kho khi đặt hàng đồng thời | Trung bình | Rất cao | Trừ kho nguyên tử trong transaction ([ADR-0005](adr/0005-chong-ban-qua-ton-kho.md)); test đồng thời (NFR-02) |
| Giá thay đổi giữa lúc thêm vào giỏ và lúc đặt | Trung bình | Trung bình | Server tính lại tổng; lệch thì báo khách xác nhận (BR-06) |
| Phạm vi phình to (thêm tính năng "tiện tay") | Cao | Cao | Bảng ngoài phạm vi (mục 3); chỉ nhận story có trong backlog |
| Frontend có hiệu ứng làm chậm tiến độ backend | Cao | Trung bình | Bỏ hiệu ứng trang trí; trang chủ theo bố cục cửa hàng quen thuộc, chỉ dùng CSS ([ADR-0010](adr/0010-khong-dung-thu-vien-hieu-ung.md)) |
| Một người làm, dễ bỏ test và review | Cao | Cao | CI bắt buộc test xanh; PR có checklist (`.github/pull_request_template.md`) |

## 12. Phát hành

Đã chạy trên production. Các mốc đã đi qua ở [09. Lộ trình](09-roadmap.md); lịch sử thay đổi của tài liệu này nằm trong git.
