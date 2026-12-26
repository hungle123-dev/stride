# PRD: Stride, cửa hàng đồ thể thao trực tuyến, bản 1

| Trạng thái | Phiên bản | Người viết | Người duyệt | Cập nhật |
|---|---|---|---|---|
| Đã duyệt | 0.3 | Hung Le | Hung Le | 2026-12-23 |

> Tài liệu này trả lời **làm gì, cho ai, để làm gì**. Nó không nói công nghệ: phần đó ở [03. Kiến trúc](03-architecture.md) và [ADR](adr/). Yêu cầu chính xác tới từng câu ở [02. SRS](02-srs.md).

## 0. Tóm tắt

Stride là thương hiệu đồ thể thao (giày, quần áo, phụ kiện) bán trực tiếp cho khách tại Việt Nam qua website của chính mình. Bản 1 cho khách tìm sản phẩm theo giới tính, loại, môn thể thao, size, màu và giá; chọn phối màu và size; đặt hàng trả tiền khi nhận (COD). Nhân viên quản lý sản phẩm, tồn kho và xử lý đơn trên trang quản trị. Thành công là: khách đặt được hàng trong ≤ 3 phút, và **không bao giờ bán quá số hàng đang có**.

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

## 3. Ngoài phạm vi bản 1

| Không làm | Lý do | Xét lại ở |
|---|---|---|
| Thanh toán online (thẻ, ví, VNPay, MoMo) | Cần webhook, idempotency, đối soát; làm riêng cho kỹ | M5 (VNPay sandbox) |
| Sàn nhiều người bán | Gấp đôi khối lượng (tách đơn, hoa hồng, trả tiền người bán) | Sau bản 2 |
| Đợt ra mắt giới hạn (drop, mở bán theo giờ) | Cần hàng đợi và chống bot; bản 1 chỉ cần không bán quá số hàng còn | M8 |
| Đổi trả, hoàn hàng | Trả hàng hoàn tiền có ở bản 2 (FR-RET-01, 02); đổi size hay đổi món thì chưa | Bản 2 |
| Mã giảm giá, chương trình thành viên | Luật cộng dồn phức tạp, không phải vấn đề cốt lõi | Bản 2 |
| Đánh giá sản phẩm, danh sách yêu thích | Không chặn luồng mua hàng | M7 (US-15, US-16) |
| Giỏ hàng khi chưa đăng nhập | Phải gộp giỏ khi đăng nhập; làm sau khi luồng chính ổn định | M5 (P1), Q5 đã chốt |
| Upload ảnh sản phẩm | Cần kho file, kiểm tra loại và kích thước file, tạo ảnh nhỏ; bản 1 nhập URL và alt | Bản 2 |
| Tự thiết kế giày, gợi ý phối đồ | Quá phức tạp, ít giá trị học backend | Không làm |
| Ứng dụng di động, đa ngôn ngữ, đa tiền tệ | Web responsive là đủ; chỉ tiếng Việt và VND | Không làm |
| Tích hợp hãng vận chuyển | Phí ship cố định là đủ cho bản 1 | Bản 2 |

## 4. Người dùng

- **Minh** (khách, 24 tuổi, chạy bộ cuối tuần). Mua trên điện thoại, biết mình đi size 42. Muốn lọc nhanh "giày chạy, nam, size 42". Ghét nhất là chọn xong mới biết hết size.
- **Hà** (khách, 30 tuổi, tập gym). Mua quần áo tập trên laptop vào buổi tối, so sánh nhiều phối màu, quan tâm giá sale.
- **Tuấn** (nhân viên vận hành). Mỗi sáng xem đơn mới, xác nhận, đóng gói, chuyển sang "đang giao". Nhập hàng mới và điều chỉnh tồn kho khi kiểm kho.

## 5. Hành trình và phạm vi bản 1

**Khách:** Vào trang chủ → Duyệt menu hoặc tìm kiếm → Lọc, sắp xếp → Xem chi tiết, chọn phối màu và size → Thêm vào giỏ → Đăng nhập hoặc đăng ký → Nhập địa chỉ → Đặt hàng COD → Xem trạng thái đơn → (Huỷ khi đơn còn chờ xác nhận).

**Nhân viên:** Đăng nhập → Thêm hoặc sửa sản phẩm, phối màu, size, tồn kho → Xem danh sách đơn theo trạng thái → Chuyển trạng thái đơn (xác nhận → đang giao → đã giao, hoặc huỷ).

Bản 1 phủ đủ các bước trên ở mức tối thiểu.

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
| US-19 | Là khách, tôi muốn được báo khi size đã hết có hàng lại, để không phải vào xem liên tục | P1 | FR-NTF-05 |

## 7. Yêu cầu phi chức năng

Chi tiết và cách đo ở [02. SRS, mục 5](02-srs.md#5-yêu-cầu-phi-chức-năng).

| ID | Yêu cầu (tóm tắt) | Kiểm chứng ở |
|---|---|---|
| NFR-01 | Trang danh sách: API p95 ≤ 300 ms với 2.000 phối màu và 25.000 SKU | M7 (load test trên VPS), đo sơ bộ ở M1 |
| NFR-02 | Không bao giờ bán quá tồn kho, kể cả 50 người đặt cùng lúc món cuối cùng | M3 (test đồng thời) |
| NFR-03 | Một yêu cầu đặt hàng gửi lại nhiều lần chỉ tạo tối đa một đơn | M3 |
| NFR-04 | Mật khẩu băm bằng thuật toán chuyên dụng; không có lỗ hổng mức cao trong OWASP Top 10 | M2, M6 |
| NFR-05 | Dùng tốt trên màn hình từ 360 px; đạt WCAG 2.1 AA ở các luồng chính | M4 |
| NFR-06 | Phần nghiệp vụ (`services`, `repositories`, `models`) có coverage ≥ 80%; mỗi quyết định lớn có ADR | CI, từ M1 |

## 8. Ràng buộc và phụ thuộc

- Dự án một người làm, theo các giai đoạn của bộ bài `LearningSE/Lessons`.
- Chi phí hạ tầng gần bằng 0: tới M5 mọi thứ chạy trên máy (Docker). M6 deploy lên VPS, domain và Cloudflare có sẵn của chủ dự án; dịch vụ ngoài dùng gói miễn phí (Resend, Cloudflare R2, GHCR).
- Ảnh sản phẩm lấy từ nguồn miễn phí bản quyền (Unsplash, Pexels) hoặc ảnh tự tạo. **Không dùng tên, logo, ảnh của thương hiệu khác.**
- Chỉ tiếng Việt và VND.

## 9. Giả định

- A1. Danh mục có khoảng 200 sản phẩm, 600 phối màu, 8.000 SKU ở bản 1; tối đa gấp 3 lần sau một năm. (Dùng để chọn cách tìm kiếm và đặt index.)
- A2. Khách mua trên điện thoại khoảng 70%.
- A3. Mỗi khách mua tối đa 5 cái cùng một SKU trong một đơn là đủ. Giới hạn này cũng hạn chế gom hàng.
- A4. Giao tiêu chuẩn miễn phí; giao nhanh 40.000₫ (đổi 2026-12-24, trước đó là 30.000₫, miễn phí từ 2.000.000₫).

## 10. Câu hỏi mở

| # | Câu hỏi | Người trả lời | Hạn | Trạng thái |
|---|---|---|---|---|
| Q1 | Trừ tồn kho lúc đặt hàng hay lúc nhân viên xác nhận? | Hung Le | M0 | **Đã chốt: lúc đặt hàng** (BR-04). Lý do: khách cần biết chắc đã mua được |
| Q2 | Khách được huỷ đơn ở trạng thái nào? | Hung Le | M0 | **Đã chốt: chỉ khi còn Chờ xác nhận** (BR-08) |
| Q4 | Tìm kiếm dùng `ILIKE` hay full-text, trigram? | Hung Le | M1 | **Đã chốt cho M1: `unaccent(lower(…)) LIKE`, không index** (CAT-05). Với 2.000 phối màu, quét tuần tự mất khoảng 6 ms. Xem lại ở M6 bằng load test; nếu không đạt thì thêm trigram |
| Q5 | Có cần giỏ hàng khi chưa đăng nhập ngay bản 1 không? | Hung Le | M3 | **Đã chốt (2026-12-23): có**, làm ở cuối M5 (CART-03, WEB-12). Lý do: khách xem demo thêm hàng vào giỏ được mà không phải đăng ký trước |
| Q6 | Lọc `gender=MEN` có gồm hàng Unisex không? | Hung Le | M1 | Mở. Hiện tại: lọc đúng giá trị, khách chọn thêm Unisex nếu muốn. Đổi thì chỉ sửa điều kiện trong `product.repository.ts` |

## 11. Rủi ro

| Rủi ro | Khả năng | Ảnh hưởng | Cách giảm |
|---|---|---|---|
| Bán quá tồn kho khi đặt hàng đồng thời | Trung bình | Rất cao | Trừ kho nguyên tử trong transaction ([ADR-0005](adr/0005-chong-ban-qua-ton-kho.md)); test đồng thời (NFR-02) |
| Giá thay đổi giữa lúc thêm vào giỏ và lúc đặt | Trung bình | Trung bình | Server tính lại tổng; lệch thì báo khách xác nhận (BR-06) |
| Phạm vi phình to (thêm tính năng "tiện tay") | Cao | Cao | Bảng ngoài phạm vi (mục 3); chỉ nhận story có trong backlog |
| Frontend có hiệu ứng làm chậm tiến độ backend | Cao | Trung bình | Bỏ hiệu ứng trang trí; trang chủ theo bố cục cửa hàng quen thuộc, chỉ dùng CSS ([ADR-0010](adr/0010-khong-dung-thu-vien-hieu-ung.md)) |
| Một người làm, dễ bỏ test và review | Cao | Cao | CI bắt buộc test xanh; PR có checklist (`.github/pull_request_template.md`) |

## 12. Kế hoạch phát hành

Chi tiết ở [09. Lộ trình và backlog](09-roadmap.md).

- M0: tài liệu, khung dự án. → M1: danh mục. → M2: tài khoản. → M3: giỏ hàng và đặt hàng. → M4: quản trị và trạng thái đơn. → **Bản 1 hoàn chỉnh sau M4.**
- M4.5: trang chủ kiểu cửa hàng. → M5: thanh toán online qua VNPay sandbox, email qua hàng đợi, metrics. → M6: Docker, CI/CD, deploy lên VPS. → M7: hiệu năng đo trên VPS, yêu thích, đánh giá. → M8: drop. → M9: diễn tập sự cố, portfolio.
- Deploy dời về M8 (2026-12-23), rồi cùng ngày đưa lên M6 sau khi M5 xong: đo hiệu năng trên VPS thật thay vì trên máy dev.

## 13. Lịch sử thay đổi

| Phiên bản | Ngày | Thay đổi | Lý do |
|---|---|---|---|
| 0.1 | 2026-12-22 | Bản nháp đầu | Chốt phạm vi sau khi tham khảo Nike VN và motionsites |
| 0.1 | 2026-12-22 | Duyệt bản 0.1 | Đạt điều kiện tài liệu của M0 |
| 0.1 | 2026-12-22 | M0: tên file `kebab-case` ở mọi nơi; thêm công cụ giữ quy ước (INF-10) | Một quy tắc đặt tên tránh lỗi hoa thường giữa Windows và Linux |
| 0.2 | 2026-12-23 | Chốt Q5 (làm giỏ tạm ở M5); upload ảnh sang bản 2; đổi thứ tự mốc, deploy dời về M8; thêm US-13 (thanh toán online), US-14 (email) | Chủ dự án muốn làm xong tính năng rồi deploy một lần |
| 0.3 | 2026-12-23 | Backlog M6: thêm US-15 (yêu thích), US-16 (đánh giá) | M6 có hai tính năng cạnh phần hiệu năng |
| 0.4 | 2026-12-23 | Đổi thứ tự mốc lần hai: M6 deploy lên VPS, M7 hiệu năng, yêu thích, đánh giá, M8 drop | Chủ dự án muốn đo hiệu năng trên VPS thật |
