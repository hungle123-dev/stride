# PRD — STRIDE

| | |
|---|---|
| **Trạng thái** | Đã duyệt cho MVP |
| **Phiên bản** | 1.1 · 09/12/2026 |
| **Chi tiết yêu cầu** | [SRS.md](SRS.md) · Thuật ngữ: [GLOSSARY.md](GLOSSARY.md) · Rà soát: [BA-REVIEW.md](BA-REVIEW.md) |

> PRD trả lời **vì sao** và **cho ai**. SRS trả lời **chính xác hệ thống phải làm gì**. Thiết kế trả lời **làm thế nào** ([bài G2.04 §2](../../../LearningSE/Lessons/gd2-quy-trinh/04-prd-srs.md)).

## 0. Tóm tắt
STRIDE là cửa hàng trực tuyến bán giày, quần áo, phụ kiện thể thao cho thị trường Việt Nam, lấy cảm hứng từ trải nghiệm của adidas.com.vn. Bản 1 (MVP) tập trung vào luồng **tìm → chọn đúng size → mua → nhận → đổi trả**, với hai cam kết kỹ thuật: **không bao giờ bán vượt tồn kho** và **không bao giờ tạo trùng đơn**.

## 1. Bối cảnh và vấn đề
- Người mua đồ thể thao online sợ nhất ba điều: **sai size**, **đặt rồi mới báo hết hàng**, **đổi trả phiền**.
- Thói quen thanh toán ở Việt Nam: COD vẫn phổ biến, nhưng COD kéo theo rủi ro bom hàng.
- Các đợt sale và release tạo tải đột biến, gấp 20 lần ngày thường. Đây chính là lúc hệ thống dễ bán vượt hoặc sập nhất.

## 2. Mục tiêu và chỉ số
| Mục tiêu | Chỉ số | Ngưỡng | Đo từ |
|---|---|---|---|
| Mua hàng trơn tru | Tỉ lệ khách bắt đầu checkout và hoàn tất | ≥ 60% | v2 (cần analytics ANA-01) |
| Tin tưởng tồn kho | Đơn bị hủy do hết hàng sau khi đặt | 0 | MVP |
| Nhanh | p95 API PLP/PDP | < 200 ms | MVP (tải thường) |
| Ổn định khi sale | Lỗi 5xx khi chạy 1.000 rps | < 0,5% | v3 (M8) |

**Mục tiêu phụ (portfolio):** chứng minh năng lực của một kỹ sư phần mềm qua từng mốc ([ROADMAP.md](../roadmap/ROADMAP.md)).

## 3. Người dùng (persona)
| Persona | Mô tả | Nhu cầu chính |
|---|---|---|
| **Minh, 24, dân văn phòng chạy bộ** | Mua giày chạy 1–2 đôi/năm, đọc kỹ review | Bộ lọc theo môn thể thao và size; review về độ vừa |
| **Lan, 30, mua quà cho cả nhà** | Mua quần áo trẻ em, quen dùng COD | Bảng size trẻ em; COD; đổi size dễ |
| **Khoa, 19, săn sneaker** | Canh giờ release, mua ngay khi mở bán | Lời nhắc; checkout cực nhanh; công bằng (chống bot) |
| **Hà, merchandiser** | Lên sản phẩm, chạy sale | Đăng sản phẩm nhanh, hẹn lịch giá sale |
| **Tuấn, vận hành đơn** | Xử lý đơn và hàng trả | Danh sách đơn rõ ràng; QA hàng trả theo bước |

## 4. Hành trình chính
1. **Khám phá:** trang chủ / menu → danh mục → lọc theo size, giá, môn → PDP.
2. **Quyết định:** xem ảnh, chọn màu và size, đọc review và độ vừa → thêm vào giỏ hoặc wishlist.
3. **Mua:** giỏ → voucher → checkout (địa chỉ, COD/VNPay) → xác nhận + email.
4. **Sau mua:** theo dõi đơn (có hoặc không có tài khoản) → nhận hàng → trả hàng trong 30 ngày → hoàn tiền.
5. **Gắn bó (v2):** tích điểm, lên hạng, voucher, lời nhắc release.

## 5. Phạm vi theo bản phát hành
| Bản | Nội dung | Mốc kỹ thuật |
|---|---|---|
| **MVP** | Catalog, PLP + lọc, tìm kiếm + gợi ý, PDP, wishlist, giỏ hàng, voucher, checkout COD + VNPay, tài khoản cơ bản, theo dõi đơn, trả hàng, outlet, help, admin cơ bản | M0–M5 |
| **v2** | Email qua message broker, GHN thật, hội viên (điểm/hạng), Google login, RBAC, review có viết, release dates, store locator | M6–M7 |
| **v3** | Flash sale/release ở tải cao, tìm kiếm nâng cao, cache, tách Payment service | M8–M9 |
| **AI** | Tìm kiếm ngữ nghĩa, tóm tắt review, trợ lý CSKH (RAG), AI shopping agent, copilot cho admin | M10–M12 |

**Ngoài phạm vi:** app native, POS, đa quốc gia, marketplace, trả góp, gift card (SRS §1.4).

## 6. Giả định, phụ thuộc
- Có tài khoản sandbox VNPay và GHN; có nhà cung cấp email (SMTP hoặc dịch vụ).
- Dữ liệu sản phẩm là seed giả lập; ảnh có giấy phép.
- Một người phát triển. Vì vậy ưu tiên **modular monolith**, không làm microservice sớm.

## 7. Câu hỏi mở
Không còn câu hỏi nào chặn MVP. 12 câu hỏi đã được chốt ở [BA-REVIEW.md §3](BA-REVIEW.md).

## 8. Rủi ro
Xem [SRS §7](SRS.md). Hai rủi ro lớn nhất: phạm vi phình to (vì mục tiêu là "giống adidas") và làm kiến trúc quá tay.
