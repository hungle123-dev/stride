# Rà soát requirement (góc nhìn BA)

> Người rà soát: BA (tự đánh giá) · Ngày: 09/12/2026
> Đối tượng: [SRS.md](SRS.md). Lần 1: bản 1.0 → 1.1 (§1–§3). Lần 2: bản 1.1 → 1.2 (§4).
> Khung đánh giá: bài [G2.03 Yêu cầu](../../../LearningSE/Lessons/gd2-quy-trinh/03-yeu-cau.md) và [G2.04 PRD/SRS](../../../LearningSE/Lessons/gd2-quy-trinh/04-prd-srs.md)

## 1. Kết luận

Bản 1.0 **chưa đủ để bắt tay vào làm**. Phần "có những chức năng gì" thì đã khá đầy đủ (khoảng 150 dòng), nhưng còn thiếu phần trả lời "**vì sao**, **làm đến đâu thì gọi là xong**, và **ai quyết định**". Bản 1.0 thực chất là bản kiểm kê tính năng (feature inventory) của một website có sẵn, chưa phải SRS của dự án.

Bản 1.1 đã xử lý toàn bộ 24 phát hiện dưới đây.

## 2. Phát hiện

### 2.1 Thiếu về cấu trúc tài liệu (theo mẫu PRD/SRS)

| # | Phát hiện | Rủi ro nếu bỏ qua | Xử lý trong v1.1 |
|---|---|---|---|
| F01 | Không có **mục tiêu và chỉ số thành công** | Không biết khi nào thì đạt, dễ làm lan man | §1.2 Mục tiêu và chỉ số |
| F02 | Không có mục **Ngoài phạm vi** | Phạm vi phình to (scope creep): app di động, đa quốc gia, marketplace… | §1.4 |
| F03 | Không có **giả định và ràng buộc** | Quyết định ngầm, không ai kiểm chứng | §1.5 |
| F04 | Không có **từ điển thuật ngữ** (ubiquitous language) | Mỗi nơi gọi một kiểu: "sản phẩm" là model, màu hay size? | §1.6 Glossary |
| F05 | Không có **user story + acceptance criteria** | Không viết được test, không biết khi nào là "Done" | §3 Story & AC (Given–When–Then) |
| F06 | Quy tắc nghiệp vụ viết bằng câu tự do | Mơ hồ ở biên: đúng 1.600.000₫ thì có được miễn ship không? | §4 viết lại theo mẫu **EARS** kèm ví dụ biên |
| F07 | NFR thiếu con số đo được | Không kiểm chứng được, không dựa vào đó để chọn kiến trúc | §5 NFR có số liệu, kèm ước lượng tải |
| F08 | Trộn **giải pháp** (bounded context, công nghệ) vào SRS | SRS bị khóa vào thiết kế | Tách sang [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) và [ROADMAP.md](../roadmap/ROADMAP.md) |
| F09 | Không có **rủi ro** và **lịch sử thay đổi** | Không theo dõi được phiên bản | §7, §8 |
| F10 | Không có cơ chế **truy vết** (traceability) | Không biết yêu cầu nào đã có test | Quy ước ID → tên test (§0) |

### 2.2 Thiếu hoặc sai về nghiệp vụ

| # | Phát hiện | Xử lý |
|---|---|---|
| F11 | **Địa chỉ sai mô hình hành chính:** v1.0 ghi Tỉnh → Quận/Huyện → Phường/Xã. Từ 01/07/2025 Việt Nam bỏ cấp huyện, chỉ còn **Tỉnh/Thành (34) → Phường/Xã/Đặc khu** | Sửa CHK-02; thêm [ADR-0008](../architecture/adr/0008-vietnam-address-two-level.md) về dữ liệu đơn vị hành chính |
| F12 | Chưa rõ mô hình **sản phẩm – màu – size** | Glossary: Product Model → Article (SKU màu, ví dụ B75806) → Sellable Unit (SKU+size) |
| F13 | Thiếu luồng **khách tự hủy đơn** | ORD-14 |
| F14 | Thiếu **hóa đơn điện tử VAT** (bắt buộc với doanh nghiệp tại VN) | EINV-01..03 (P1) |
| F15 | Thiếu **chống bom hàng COD**, rủi ro rất phổ biến ở VN | ORD-15: chặn COD với khách có ≥ 2 lần từ chối nhận hàng |
| F16 | Thiếu **IPN/callback** và **đối soát** thanh toán online | PAY-01..05 |
| F17 | Thiếu thời hạn **giữ hàng** khi chờ thanh toán online | BR-13: 15 phút |
| F18 | Thiếu **làm tròn** giá sale theo % | BR-14 |
| F19 | Thiếu tính năng **báo khi có hàng** (back-in-stock) | WISH-06 (P2) |
| F20 | Thiếu **import sản phẩm** hàng loạt và quản lý media | ADM-12, ADM-13 |
| F21 | Thiếu tra cứu đơn của khách **không có tài khoản**, sau khi đặt xong | ORD-01 đã có; thêm link tra cứu trong email (ORD-13) |
| F22 | Thiếu **pháp lý**: thông tin doanh nghiệp ở footer, đăng ký website TMĐT với Bộ Công Thương, Luật Bảo vệ dữ liệu cá nhân 2025 (hiệu lực 01/01/2026) | LEG-01..04 |
| F23 | Thiếu **analytics/tracking** (funnel xem → giỏ → mua) | ANA-01, ANA-02 |
| F24 | Thiếu xử lý **sản phẩm ngừng bán** (URL cũ) | SEO-01: 301 về danh mục, hoặc trang "hết hàng" kèm gợi ý |

## 3. Câu hỏi mở → quyết định đề xuất

Trong vai BA, tôi tự chốt các câu hỏi để dự án không bị chặn. Mỗi quyết định có lý do, và có điều kiện để xem lại nếu bạn muốn đổi.

| # | Câu hỏi | Quyết định đề xuất | Lý do | Xem lại khi |
|---|---|---|---|---|
| Q1 | Thương hiệu | Tên tạm **STRIDE** (package `com.stride`); logo chữ đơn giản; ảnh sản phẩm dùng ảnh placeholder hoặc ảnh có giấy phép (Unsplash) | Tránh vi phạm thương hiệu; đổi tên chỉ là đổi cấu hình và nội dung | Khi có brand thật |
| Q2 | Frontend | **API-first, làm song song theo lát cắt dọc.** Mỗi tính năng: thiết kế API (OpenAPI) → backend → giao diện **Next.js (SSR)** trong cùng mốc, từ M1 | Trang PLP/PDP cần SSR cho SEO; tách FE/BE để backend là trọng tâm thể hiện DDD; tận dụng phần Js-React bạn đang học | Nếu muốn ra demo nhanh: dùng Thymeleaf cho admin |
| Q3 | Thanh toán | MVP: **COD + VNPay (sandbox)**, đặt sau port `PaymentGateway`. MoMo thêm sau như một adapter thứ hai | VNPay có sandbox công khai, phổ biến; adapter thứ hai sẽ chứng minh giá trị của hexagonal | — |
| Q4 | Vận chuyển | **GHN** (đúng như adidas VN dùng), đặt sau `ShippingPort`. MVP dùng adapter giả (fake); bản thật gọi GHN sandbox ở M6 | Có sandbox; adapter giả giúp test không phụ thuộc bên ngoài | — |
| Q5 | Hội viên trong MVP? | **Không.** MVP chỉ có tài khoản. Loyalty (điểm, hạng) làm ở **M6** | Loyalty là bài toán hướng sự kiện kinh điển (cộng điểm khi `OrderDelivered`), nên dùng để minh họa event-driven + outbox | — |
| Q6 | Dữ liệu ban đầu | **Seed** ~120 model × 2–4 màu × 6–12 size (≈ 3.000 sellable unit), sinh bằng script; có import CSV ở P1 | Đủ để test bộ lọc, phân trang, hiệu năng | — |
| Q7 | Kho | **Một kho** ở MVP. Mô hình `StockItem` theo SKU, chưa có `warehouseId` (YAGNI) | Chưa có yêu cầu nhiều kho; thêm `warehouseId` sau là thay đổi cộng thêm | Khi có click & collect |
| Q8 | Quy mô | Xem §5.1 SRS: bình thường 50 rps, sale 1.000 rps đọc / 30 đơn/giây, release 2.000 người tranh 200 đôi | Số liệu đủ "thật" để dùng cho load test và giải thích thiết kế | Sau load test M4 |
| Q9 | Ngôn ngữ, tiền tệ | Chỉ tiếng Việt, chỉ VND. Code và API bằng tiếng Anh, tài liệu tiếng Việt | Dễ đọc cho người Việt; code tiếng Anh theo chuẩn quốc tế | — |
| Q10 | Kênh bán | Chỉ web. Không có app, không bán tại cửa hàng (POS) | Giữ phạm vi | — |
| Q11 | Hạ tầng triển khai | 1 VM chạy Docker Compose, **Nginx** làm điểm vào (TLS, định tuyến, rate limit) từ M1; scale ngang ở M8 | Rẻ, đủ tải MVP; Nginx cần ngay vì TLS và một domain, không chỉ để chia tải ([ADR-0010](../architecture/adr/0010-nginx-edge-reverse-proxy.md)) | Khi cần > 1 instance |
| Q12 | Thư viện backend | Spring Data JPA cho ghi, `JdbcClient` cho đọc; Lombok chỉ ở adapter; không MapStruct, không WebFlux | Xem [TECH-STACK §2](../architecture/TECH-STACK.md) | — |

## 4. Rà soát lần 2 (SRS 1.1 → 1.2)

Đọc chéo SRS với kiến trúc và roadmap; mỗi phát hiện đã sửa trong tài liệu tương ứng.

| # | Phát hiện | Xử lý |
|---|---|---|
| F25 | Ước lượng tải sai: 1.000 rps đọc × 3% chuyển đổi không ra 30 đơn/giây (3% là theo phiên, không theo request) | SRS §5.1: ~4 đơn/giây thực tế, thiết kế cho đỉnh 30 đơn/giây |
| F26 | Một số yêu cầu P0 (= MVP) lại được xếp vào M6–M7: đăng nhập Google, trang consent, RBAC | Tách ACC-07 (Google, P1); ACC-04, ADM-10 xuống P1; thêm ADM-15 (P0) để vẫn bảo vệ trang quản trị ở MVP |
| F27 | PAY-04 (truy vấn cổng trước khi hủy) để P1, trong khi MVP đã có VNPay: khách trả tiền xong vẫn có thể bị hủy đơn | PAY-04 lên P0; thêm US-04 AC6 cho IPN đến sau khi đơn đã hủy |
| F28 | Mã `INV-*` vừa dùng cho hóa đơn, vừa bị hiểu là Inventory | Đổi thành `EINV-*` |
| F29 | Ví dụ size lẫn lộn (size 42 trong story, UK trong PDP-06 và Glossary) | Thống nhất theo UK: `B75806-080` = size 8 UK |
| F30 | Chưa nói rõ lúc nào `onHand` giảm với đơn COD | US-03 AC1: COD chốt tồn kho ngay lúc đặt; online chốt khi có IPN ([DOMAIN-MODEL §2](../architecture/DOMAIN-MODEL.md)) |
