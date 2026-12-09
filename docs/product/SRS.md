# SRS — STRIDE: Website E-commerce Thời trang Thể thao

| Phiên bản | Ngày | Trạng thái | Ghi chú |
|---|---|---|---|
| 1.0 | 09/12/2026 | Thay thế | Kiểm kê tính năng từ việc nghiên cứu adidas.com.vn |
| 1.1 | 09/12/2026 | Thay thế | Rà soát BA: bổ sung mục tiêu, phạm vi, glossary, story/AC, EARS, NFR có số; chốt 10 câu hỏi mở. Xem [BA-REVIEW.md](BA-REVIEW.md) |
| 1.2 | 09/12/2026 | Thay thế | Chia lại mốc theo lát cắt dọc (M1–M5); sửa ước lượng tải; tách ACC-07, ADM-15; PAY-04 lên P0; đổi INV → EINV |
| **1.3** | 09/12/2026 | **Bản hiện hành** | M1 chạy ở máy qua Nginx, không phải staging (khớp ROADMAP: CD từ M5) |

> **Nguồn:** nghiên cứu adidas.com.vn ngày 09/12/2026 (trang chủ, menu, PLP, PDP, tìm kiếm, giỏ hàng, wishlist, theo dõi đơn, cửa hàng, release dates, outlet, help center, adiClub).
> **Nguyên tắc:** chỉ **lấy cảm hứng** về chức năng và trải nghiệm. Thương hiệu, logo, ảnh, nội dung là của riêng dự án (tên tạm: **STRIDE**).
> **Phạm vi tài liệu:** chỉ mô tả *cái gì* và *vì sao*. *Làm thế nào* nằm ở [ARCHITECTURE.md](../architecture/ARCHITECTURE.md); *làm khi nào và học được gì* nằm ở [ROADMAP.md](../roadmap/ROADMAP.md).

## 0. Quy ước

- **Mức ưu tiên:** **P0** = MVP (bắt buộc) · **P1** = bản 2 · **P2** = mở rộng.
- **Từ khóa:** *phải* = bắt buộc; *nên* = mong muốn; *có thể* = tùy chọn.
- `[Suy luận]` = không quan sát được trực tiếp (ví dụ phải đặt đơn thật mới thấy); được suy ra từ trang trợ giúp hoặc thực tiễn chung.
- **Mốc** = milestone trong ROADMAP (M0…M12) mà yêu cầu được làm.
- **Truy vết:** mỗi test nghiệm thu ghi ID yêu cầu trong `@DisplayName`, ví dụ `@DisplayName("[CART-10] rejects quantity above 5")`. Một script trong CI liệt kê các ID chưa có test (bài G2.04 §6).

---

## 1. Tổng quan

### 1.1 Bối cảnh và vấn đề
Người mua đồ thể thao tại Việt Nam cần: tìm đúng mẫu, đúng size, biết chắc còn hàng, thanh toán theo cách quen thuộc (COD, ví, thẻ), giao hàng tin cậy, và đổi trả dễ. Dự án xây dựng một cửa hàng trực tuyến đáp ứng những nhu cầu đó. Đồng thời, đây là **dự án portfolio** để thể hiện năng lực kỹ thuật phần mềm từ đầu đến cuối: yêu cầu → thiết kế DDD/Hexagonal → kiểm thử → vận hành → mở rộng → AI.

### 1.2 Mục tiêu và chỉ số

| # | Mục tiêu | Chỉ số đo | Ngưỡng đạt |
|---|---|---|---|
| G1 | Khách mua được hàng từ đầu đến cuối | Tỉ lệ checkout thành công trong E2E test | 100% kịch bản P0 xanh |
| G2 | Không bao giờ bán vượt tồn kho | Số đơn bán vượt trong load test "2.000 người tranh 200 đôi" | **0** |
| G3 | Trang nhanh | p95 API đọc PLP/PDP | < 200 ms ở tải thường (M2); < 200 ms ở 1.000 rps (M8) |
| G4 | Lõi nghiệp vụ dễ thay đổi | Thêm cổng thanh toán (MoMo) hoặc thêm kênh (AI agent) | 0 dòng sửa trong `ordering/domain` và `ordering/application` (NFR-12) |
| G5 | Chất lượng | Mutation score ở `domain` (PIT) | ≥ 75% (từ M4) |
| G6 | Vận hành được | SLO khả dụng checkout | 99.5% / 30 ngày (đo từ M6) |

### 1.3 Người dùng và stakeholder

| Nhóm | Vai trò | Mức ảnh hưởng / quan tâm |
|---|---|---|
| Khách vãng lai (Guest) | Duyệt, tìm, mua không cần tài khoản, tra đơn bằng mã đơn + email | Cao / Cao |
| Khách có tài khoản (Customer) | Như Guest + sổ địa chỉ, lịch sử đơn, wishlist đồng bộ, đổi trả tự phục vụ | Cao / Cao |
| Hội viên (Member, từ M6) | Như Customer + điểm, hạng, voucher | Trung bình / Cao |
| Merchandiser | Quản lý sản phẩm, giá, danh mục, nội dung | Cao / Cao |
| Order Ops | Xử lý đơn, đổi trả, QA, hoàn tiền | Cao / Cao |
| CSKH | Tra cứu, hỗ trợ khách | Trung bình / Cao |
| Admin | Người dùng, phân quyền, cấu hình | Cao / Trung bình |
| Hệ thống ngoài | VNPay, GHN, dịch vụ email/SMS, Google OIDC, nhà cung cấp hóa đơn điện tử | — |
| Cơ quan quản lý | Bộ Công Thương (website TMĐT), cơ quan bảo vệ dữ liệu cá nhân, thuế | Cao / Thấp |

### 1.4 Ngoài phạm vi (không làm)
App di động native; POS tại cửa hàng; đa quốc gia và đa tiền tệ; marketplace nhiều người bán; trả góp; sản phẩm cá nhân hóa (in tên số); quà tặng gói (gift wrap); thẻ quà tặng (gift card); nhiều kho / click & collect (xem lại khi có yêu cầu).

### 1.5 Giả định và ràng buộc
- **A1** Giá niêm yết đã gồm VAT; một mức thuế suất VAT cho mọi sản phẩm.
- **A2** Một kho duy nhất; tồn kho được quản lý trên hệ thống này (không đồng bộ với ERP).
- **A3** Mỗi đơn hàng giao đến một địa chỉ; có thể chia thành nhiều kiện.
- **A4** Dữ liệu sản phẩm ban đầu là seed giả lập (khoảng 3.000 sellable unit).
- **C1** Java 25 LTS + Spring Boot 4.x, PostgreSQL; kiến trúc DDD + Hexagonal theo [CODE-STRUCTURE](../architecture/CODE-STRUCTURE.md).
- **C2** Đơn vị hành chính Việt Nam theo mô hình 2 cấp (từ 01/07/2025): Tỉnh/Thành → Phường/Xã/Đặc khu.
- **C3** Không lưu dữ liệu thẻ; thanh toán thẻ đi qua trang của cổng thanh toán (redirect).

### 1.6 Thuật ngữ
Toàn bộ thuật ngữ (ubiquitous language) nằm ở [GLOSSARY.md](GLOSSARY.md). SRS dùng đúng các thuật ngữ đó: `ProductModel`, `Article`, `SellableUnit`/`Sku`, `StockItem`, `Reservation`, `Cart`, `Order`, `OrderLine`…

---

## 2. Yêu cầu chức năng

### 2.1 Layout chung: Header, Navigation, Footer

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| NAV-01 | Thanh thông báo trên cùng (announcement bar) xoay vòng nhiều thông điệp; bấm vào mở popup chi tiết ưu đãi | P0 |
| NAV-02 | Thanh tiện ích: Tìm cửa hàng, Trợ giúp, Wishlist, Theo dõi đơn hàng | P0 |
| NAV-03 | Menu chính: NAM, NỮ, TRẺ EM, THỂ THAO, CÁC NHÃN HIỆU, OUTLET | P0 |
| NAV-04 | Mega menu nhiều cấp. Ví dụ NAM → {Mới ra mắt, Tất cả, GIÀY, QUẦN ÁO, PHỤ KIỆN}; GIÀY → {Tất cả, Hàng mới về, Sneaker, Chạy bộ, Bóng đá, Tập luyện, Lifestyle, Bóng rổ, Quần vợt, Dép, Golf} | P0 |
| NAV-05 | Menu sinh ra từ cây danh mục; sắp xếp và ẩn/hiện được từ trang quản trị | P1 |
| NAV-06 | Mobile: menu hamburger dạng panel trượt, đi sâu từng cấp, có nút quay lại | P0 |
| NAV-07 | Icon: Tài khoản, Tìm kiếm, Wishlist, Giỏ hàng (có badge số lượng) | P0 |
| NAV-08 | Breadcrumb trên PLP và PDP | P0 |
| NAV-09 | Footer: Sản phẩm, Thể thao, Bộ sưu tập, Công ty, Hỗ trợ (Trợ giúp, Cửa hàng, Bảng size, Thanh toán, Giao hàng, Đổi trả, Khuyến mãi, Sitemap), Mạng xã hội, Cookie, Bảo mật, Điều khoản | P0 |
| NAV-10 | Khối "Ý kiến của bạn" và nút "Trở về đầu trang" | P1 |
| NAV-11 | Banner cookie consent (đồng ý/từ chối theo từng loại; mặc định chỉ bật cookie cần thiết) | P0 |

### 2.2 Trang chủ & nội dung marketing

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| HOME-01 | Hero banner (ảnh/video), tiêu đề, mô tả, CTA "Mua ngay" | P0 |
| HOME-02 | Carousel sản phẩm theo tab (theo bộ sưu tập), có tab "Xem tất cả" | P0 |
| HOME-03 | Khối chiến dịch: tiêu đề + carousel sản phẩm | P0 |
| HOME-04 | "Chỉ dành cho bạn": gợi ý theo lịch sử xem | P1 |
| HOME-05 | Lookbook: bộ phối đồ → danh sách sản phẩm trong bộ | P2 |
| HOME-06 | "What's Hot": lưới thẻ chiến dịch | P0 |
| HOME-07 | Lối tắt danh mục: Giày / Quần / Áo / Phụ kiện | P0 |
| HOME-08 | Khối văn bản SEO cuối trang | P1 |
| HOME-09 | Khối trang chủ cấu hình qua CMS: thứ tự, lịch hiển thị (từ ngày – đến ngày) | P1 |

### 2.3 Danh mục sản phẩm (PLP) & bộ lọc

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| PLP-01 | Tiêu đề danh mục + mô tả ngắn có nút "Xem thêm" | P0 |
| PLP-02 | Danh mục con dạng carousel | P0 |
| PLP-03 | Thẻ sản phẩm: ảnh (đổi ảnh khi hover), ♥ wishlist, giá (hoặc giá sale + giá gốc gạch ngang + % giảm), tên, dòng, số màu, badge (Best Seller, Mới, Giảm giá…), số sao + số review | P0 |
| PLP-04 | Tổng số kết quả ("Tìm thấy 1.868 sản phẩm") | P0 |
| PLP-05 | Phân trang 48 sản phẩm mỗi trang; số trang nằm trên URL | P0 |
| PLP-06 | Drawer "LỌC & SẮP XẾP" hiển thị số bộ lọc đang áp dụng; chip để gỡ từng bộ lọc; nút "Xoá tất cả" | P0 |
| PLP-07 | Sắp xếp: Liên quan (mặc định), Giá thấp→cao, Giá cao→thấp, Mới nhất, Bán chạy nhất | P0 |
| PLP-08 | Bộ lọc: Giới tính, Kích cỡ, Môn thể thao, Dòng, Loại sản phẩm, Màu, Bộ sưu tập, Hàng mới về, Đang giảm giá, Khoảng giá (min–max VND), Kiểu đóng | P0 |
| PLP-09 | Mỗi giá trị lọc hiện số lượng sản phẩm (facet count); giá trị cho 0 kết quả thì bị làm mờ | P0 |
| PLP-10 | Trạng thái lọc nằm trên URL; tổ hợp phổ biến có URL thân thiện (`/nam-giay-chay-bo`) | P0 |
| PLP-11 | Chèn khối nội dung (banner, video) giữa lưới | P2 |
| PLP-12 | Cuối trang: link danh mục liên quan + nội dung SEO | P1 |
| PLP-13 | Thẻ sản phẩm chỉ hiện Article **đã đăng bán** và **còn ít nhất 1 size có hàng**; Article hết sạch bị đẩy xuống cuối hoặc ẩn (cấu hình được) | P0 |

### 2.4 Tìm kiếm

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| SRCH-01 | Ô tìm kiếm trên header; trên mobile mở thành panel | P0 |
| SRCH-02 | Gợi ý theo tiền tố sau khi gõ ≥ 2 ký tự, tối đa 10 gợi ý, phản hồi trong < 100 ms, có link "Xem tất cả '…'" | P0 |
| SRCH-03 | Trang kết quả dùng chung giao diện và bộ lọc với PLP | P0 |
| SRCH-04 | Không phân biệt dấu tiếng Việt và hoa/thường ("giay chay" khớp "Giày chạy") | P0 |
| SRCH-05 | Chịu được lỗi chính tả; hiểu từ đồng nghĩa (sneaker ≈ giày thể thao) | P1 |
| SRCH-06 | Dropdown có gợi ý sản phẩm (ảnh + giá), tìm kiếm gần đây, tìm kiếm phổ biến | P1 |
| SRCH-07 | Không có kết quả: gợi ý từ khóa gần đúng + sản phẩm bán chạy | P1 |
| SRCH-08 | Tìm kiếm theo ngữ nghĩa ("giày chạy marathon nhẹ, đế êm") | P2 (M10) |

### 2.5 Chi tiết sản phẩm (PDP)

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| PDP-01 | URL `/{slug}/{articleCode}.html`; mỗi phối màu có URL riêng | P0 |
| PDP-02 | Gallery ≥ 4 ảnh, có zoom; mobile vuốt ngang | P0 |
| PDP-03 | Badge, điểm sao trung bình + số review (bấm vào thì cuộn tới phần review) | P0 |
| PDP-04 | Tên, dòng, giá / giá sale / % giảm | P0 |
| PDP-05 | Chọn màu bằng thumbnail; hiện tên phối màu; chọn màu khác thì đổi URL | P0 |
| PDP-06 | Lưới size (giày UK 3.5–13; quần áo XS–3XL); size hết hàng bị gạch; size còn ≤ 3 hiện "Sắp hết hàng" | P0 |
| PDP-07 | Link "Hướng dẫn chọn kích cỡ" mở bảng size theo nhóm | P0 |
| PDP-08 | Gợi ý độ vừa ("Đúng kích cỡ"), tổng hợp từ đánh giá | P1 |
| PDP-09 | Nút "Thêm vào giỏ" (bắt buộc chọn size) và ♥ Wishlist | P0 |
| PDP-10 | Hiện ghi chú "Không áp dụng khuyến mãi" nếu Article có cờ `PromotionExcluded` | P0 |
| PDP-11 | Số điểm hội viên sẽ nhận nếu mua ("Mua và nhận 290 điểm") | P1 (M6) |
| PDP-12 | USP: miễn phí vận chuyển, đổi trả 30 ngày | P0 |
| PDP-13 | Thanh "Thêm vào giỏ" cố định khi cuộn (sticky) | P1 |
| PDP-14 | Thông số nổi bật dạng icon (Tốt nhất cho: Chạy đua; Cự ly: 0–42 km+) | P1 |
| PDP-15 | Accordion "Mô tả" và "Thông tin chi tiết" (dáng, chất liệu, màu, mã sản phẩm) | P0 |
| PDP-16 | Khối câu chuyện sản phẩm (heading + ảnh) | P2 |
| PDP-17 | Carousel "Hoàn thiện phong cách" | P1 |
| PDP-18 | Carousel "Bạn có thể sẽ thích" | P0 |
| PDP-19 | Ghi nhận "Sản phẩm xem gần đây" (tối đa 20, mới nhất trước, không trùng) | P1 |
| PDP-20 | Sản phẩm "Dành riêng cho hội viên": khách thường xem được nhưng không mua được | P2 |
| PDP-21 | Dữ liệu có cấu trúc schema.org (Product, Offer, AggregateRating, BreadcrumbList) | P1 |

### 2.6 Đánh giá (Reviews)

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| REV-01 | Tổng quan: điểm trung bình (1 chữ số thập phân), tổng số review, phân bố theo số sao | P0 |
| REV-02 | Thanh đánh giá theo thuộc tính: Thoải mái, Chất lượng, Kích cỡ (nhỏ↔lớn), Độ rộng (hẹp↔rộng) | P1 |
| REV-03 | Tóm tắt review bằng AI, có ghi chú "do AI tạo" | P2 (M10) |
| REV-04 | Lọc theo số sao; sắp xếp: Liên quan, Mới nhất, Hữu ích, Điểm cao nhất, Điểm thấp nhất | P0 |
| REV-05 | Mỗi review gồm: số sao, ngày, tiêu đề, nội dung ("Đọc thêm"), tên hiển thị, nhãn "Người mua đã xác minh", 👍/👎 hữu ích, "Báo cáo" | P0 |
| REV-06 | Phân trang review (10 mỗi lần) | P0 |
| REV-07 | Viết review: phải đăng nhập; gắn nhãn "đã xác minh" nếu đã nhận hàng SKU đó; mỗi khách viết 1 review cho mỗi Article; review chờ duyệt trước khi hiện | P1 |
| REV-08 | Tự động gắn cờ review có từ ngữ vi phạm, chờ người duyệt | P2 (M10) |

### 2.7 Wishlist

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| WISH-01 | ♥ trên thẻ sản phẩm và PDP để thêm/bỏ (theo Article) | P0 |
| WISH-02 | Khách chưa đăng nhập: lưu ở trình duyệt; khi đăng nhập thì gộp vào tài khoản (không trùng) | P0 |
| WISH-03 | Trang /wishlists: danh sách, trạng thái rỗng kèm CTA, "Xem gần đây" | P0 |
| WISH-04 | Từ wishlist chọn size rồi thêm vào giỏ | P1 |
| WISH-05 | Chia sẻ wishlist qua link | P2 |
| WISH-06 | Đăng ký "Báo khi có hàng" cho size đã hết; gửi email khi có hàng lại | P2 |

### 2.8 Giỏ hàng

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| CART-01 | Popup xác nhận sau khi thêm (ảnh, size, giá, "Xem giỏ" / "Thanh toán") | P0 |
| CART-02 | Trang giỏ: "Giỏ hàng (n sản phẩm)"; mỗi dòng có ảnh, tên, màu, size (sửa được), số lượng (sửa được), giá, xóa, chuyển sang wishlist | P0 |
| CART-03 | Tóm tắt: tạm tính, phí ship, giảm giá, tổng (đã gồm VAT) | P0 |
| CART-04 | Nhập voucher; báo lỗi cụ thể (hết hạn, chưa đạt giá trị tối thiểu, sản phẩm bị loại trừ, hết lượt…) | P0 |
| CART-05 | Thông báo "Mua thêm X₫ để được miễn phí vận chuyển" | P1 |
| CART-06 | Giỏ trống: "Giỏ hàng của bạn trống" + CTA | P0 |
| CART-07 | Carousel "Xem gần đây", "Gợi ý cho bạn" | P1 |
| CART-08 | Giỏ khách vãng lai lưu 30 ngày; khi đăng nhập, gộp vào giỏ tài khoản (cùng SKU thì cộng số lượng, vẫn tôn trọng giới hạn) | P0 |
| CART-09 | Mỗi lần mở giỏ: kiểm tra lại giá và tồn kho; báo dòng hết hàng hoặc giá đã thay đổi | P0 |
| CART-10 | Tối đa **5** đơn vị cho mỗi SKU; tối đa **20** đơn vị cho cả giỏ | P0 |

### 2.9 Thanh toán (Checkout) `[Suy luận]`

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| CHK-01 | Cho phép mua không cần tài khoản (guest, dùng email); gợi ý đăng nhập | P0 |
| CHK-02 | Thông tin giao hàng: họ tên, SĐT (định dạng VN), email, **Tỉnh/Thành → Phường/Xã/Đặc khu**, địa chỉ chi tiết; khách có tài khoản chọn được từ sổ địa chỉ | P0 |
| CHK-03 | Phương thức giao hàng: Tiêu chuẩn (phí + khoảng ngày dự kiến) | P0 |
| CHK-04 | Phương thức thanh toán: COD (chỉ khi tổng ≤ 5.000.000₫), VNPay (thẻ ATM nội địa, thẻ quốc tế, QR) | P0 |
| CHK-05 | Áp voucher; dùng điểm hoặc phần thưởng hội viên | P0 / P1 |
| CHK-06 | Xem lại đơn → Đặt hàng → trang xác nhận (mã đơn) + email xác nhận | P0 |
| CHK-07 | Tick đồng ý Điều khoản & Chính sách bảo mật (bắt buộc); đăng ký bản tin (tùy chọn, mặc định không tick) | P0 |
| CHK-08 | Hiện tổng tiền cuối cùng trước khi đặt; nếu giá thay đổi so với lúc vào giỏ thì phải báo và khách xác nhận lại | P0 |
| CHK-09 | Mỗi lần bấm "Đặt hàng" mang một idempotency key; bấm hai lần hoặc mạng chập chờn vẫn chỉ tạo **một** đơn | P0 |
| CHK-10 | Địa chỉ thanh toán (hóa đơn) khác địa chỉ giao hàng; nhập MST công ty để xuất hóa đơn | P1 |

### 2.10 Thanh toán online (Payment)

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| PAY-01 | Chuyển khách sang cổng VNPay với số tiền và mã đơn; nhận kết quả qua **return URL** (để hiển thị) và **IPN** (để làm căn cứ) | P0 |
| PAY-02 | Kiểm chữ ký (checksum) của mọi callback; sai chữ ký thì từ chối và ghi log cảnh báo | P0 |
| PAY-03 | Xử lý IPN idempotent: nhận cùng một IPN nhiều lần thì chỉ ghi nhận một lần | P0 |
| PAY-04 | Không nhận IPN trong 15 phút: chủ động truy vấn trạng thái giao dịch rồi mới hủy. IPN thành công đến **sau khi** đơn đã hủy thì tự động hoàn tiền | P0 |
| PAY-05 | Đối soát hằng ngày: so giao dịch của cổng với đơn trong hệ thống, báo chênh lệch | P2 |

### 2.11 Đơn hàng, theo dõi, đổi trả & hoàn tiền

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| ORD-01 | /order-tracker: nhập Mã đơn + Email → xem trạng thái, hoặc bắt đầu trả hàng | P0 |
| ORD-02 | Khách có tài khoản: "Đơn hàng của tôi" (danh sách + chi tiết) | P0 |
| ORD-03 | Trạng thái đơn theo §4.3 (máy trạng thái) | P0 |
| ORD-04 | Tích hợp GHN: tạo vận đơn, nhận webhook trạng thái, hiện mã tra cứu | P0 (M6 dùng GHN thật) |
| ORD-05 | Đổi địa chỉ giao khi đơn chưa bàn giao cho vận chuyển | P1 |
| ORD-06 | Hệ thống tự hủy (toàn bộ hoặc từng dòng) khi: hết hàng, thanh toán thất bại hoặc quá hạn, địa chỉ không hợp lệ; hoàn tiền phần bị hủy | P0 |
| ORD-07 | Khách tạo yêu cầu trả hàng trong 30 ngày: chọn dòng, lý do, ảnh | P0 |
| ORD-08 | Điều kiện trả: chưa sử dụng, còn tem nhãn; giày còn hộp gốc nguyên nhãn | P0 |
| ORD-09 | Kiểm định hàng trả (QA) ≤ 14 ngày làm việc → Duyệt / Từ chối (từ chối thì gửi trả hàng lại cho khách) | P0 |
| ORD-10 | Hoàn tiền về phương thức gốc; đơn COD thì thu số tài khoản ngân hàng **qua form bảo mật**, nếu khách không có tài khoản thì cấp voucher bằng giá trị hoàn | P0 |
| ORD-11 | Xử lý voucher khi trả hàng hoặc hủy một phần (§4.4 BR-17) | P1 |
| ORD-12 | Thu hồi điểm của dòng bị trả | P1 (M6) |
| ORD-13 | Email ở mỗi mốc: xác nhận đơn, đã bàn giao vận chuyển, đã giao, hủy, nhận hàng trả, hoàn tiền. Email có link tra cứu đơn (không cần đăng nhập, link có token hết hạn) | P0 |
| ORD-14 | Khách tự hủy đơn khi đơn chưa chuyển sang `PROCESSING` | P0 |
| ORD-15 | Chống bom hàng: khách (theo SĐT/email) có ≥ 2 đơn COD bị từ chối nhận thì bị tắt COD | P1 |

### 2.12 Hóa đơn điện tử (E-invoice)

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| EINV-01 | Xuất hóa đơn GTGT điện tử khi đơn chuyển sang `DELIVERED` (qua nhà cung cấp hóa đơn, đặt sau một port) | P1 |
| EINV-02 | Khách nhập thông tin công ty (tên, MST, địa chỉ) lúc checkout | P1 |
| EINV-03 | Trả hàng thì xuất hóa đơn điều chỉnh | P2 |

### 2.13 Tài khoản & xác thực

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| ACC-01 | Đăng ký/đăng nhập bằng email + mật khẩu | P0 |
| ACC-02 | Xác minh email; quên mật khẩu (link một lần, hết hạn sau 30 phút) | P0 |
| ACC-03 | Hồ sơ (tên, ngày sinh, giới tính, SĐT); sổ địa chỉ (≤ 10 địa chỉ, 1 địa chỉ mặc định) | P0 |
| ACC-04 | Trang quản lý đồng ý (consent): bản tin, cá nhân hóa, cookie; rút lại đồng ý bất kỳ lúc nào | P1 |
| ACC-05 | Tự xóa tài khoản; tải xuống dữ liệu cá nhân của mình | P1 |
| ACC-06 | Khóa tài khoản tạm thời sau 5 lần đăng nhập sai trong 15 phút | P0 |
| ACC-07 | Đăng nhập bằng Google (OIDC); tài khoản trùng email thì liên kết sau khi xác minh | P1 |

### 2.14 Hội viên (Loyalty) — từ M6

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| LOY-01 | Panel hội viên: điểm hiện có, Đơn hàng / Phần thưởng / Lịch sử điểm; mã QR thẻ hội viên; các tab Dành cho bạn / Phần thưởng / Tích điểm | P1 |
| LOY-02 | Tích điểm khi: đăng ký, hoàn thiện hồ sơ, mua hàng, viết review được duyệt | P1 |
| LOY-03 | Điểm mua hàng được ghi nhận sau khi đơn `DELIVERED`; không tính điểm cho giao dịch trước khi tham gia | P1 |
| LOY-04 | 4 hạng: H1 0–999 · H2 1.000–3.999 · H3 4.000–11.999 · H4 ≥ 12.000 điểm | P1 |
| LOY-05 | Quyền lợi: H1 miễn ship + voucher chào mừng 10%; H2 quà sinh nhật; H3 mua sớm sản phẩm release; H4 sự kiện VIP | P1 |
| LOY-06 | Ví voucher: mã, nút sao chép, hạn, điều kiện | P1 |
| LOY-07 | Lịch sử điểm (sổ cái): cộng/trừ, lý do, đơn liên quan; số dư = tổng các bút toán | P1 |
| LOY-08 | Trả hàng thì trừ điểm, có thể xuống hạng | P1 |

### 2.15 Khuyến mãi & giá

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| PRM-01 | Giá niêm yết đã gồm VAT; giá sale có thời gian bắt đầu và kết thúc | P0 |
| PRM-02 | Voucher: giảm % (có trần) hoặc số tiền cố định; giá trị đơn tối thiểu; giới hạn lượt dùng tổng và theo khách; thời hạn; phạm vi (danh mục, Article, hội viên, hạng) | P0 |
| PRM-03 | Cờ `PromotionExcluded` trên Article | P0 |
| PRM-04 | Chương trình theo mùa có trang điều khoản riêng; quà tặng kèm khi mua | P2 |
| PRM-05 | Outlet: danh mục ảo gồm các Article đang có giá sale | P0 |
| PRM-06 | Mỗi đơn dùng tối đa **1** voucher (MVP) | P0 |

### 2.16 Release Dates

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| REL-01 | Trang lịch: thẻ "SẮP RA MẮT" (dòng, ngày giờ mở bán, tên, giá) | P1 |
| REL-02 | "ĐẶT LỜI NHẮC" (cần đăng nhập) → email 15 phút trước giờ mở bán | P1 |
| REL-03 | Đúng giờ thì tự chuyển sang đang bán; mỗi khách mua tối đa 1 đơn vị; có hàng đợi ảo hoặc rate limit chống bot | P2 (M8) |

### 2.17 Tìm cửa hàng

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| STO-01 | Tìm theo tỉnh/thành, địa chỉ hoặc vị trí hiện tại (sắp xếp theo khoảng cách) | P1 |
| STO-02 | Thẻ cửa hàng: tên, loại, địa chỉ, "Đang mở – Đóng lúc 22:00" / "Đóng cửa – Mở 09:00" (theo giờ Việt Nam) | P1 |
| STO-03 | Bản đồ + trang chi tiết (giờ mở cửa theo ngày, SĐT, chỉ đường) | P2 |

### 2.18 Trợ giúp / CMS

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| HLP-01 | /help: banner "Trợ giúp về đơn hàng", FAQ phổ biến | P0 |
| HLP-02 | Nhóm chủ đề: Sản phẩm, Đặt hàng, Khuyến mãi, Thanh toán, Bảng size, Giao hàng, Trả hàng & Hoàn tiền, Tài khoản, Công ty, Hội viên | P0 |
| HLP-03 | Trang bài viết: "Trở lại", rich text, "Bài viết có hữu ích không? Có/Không", câu hỏi liên quan | P0 |
| HLP-04 | Khối liên hệ CSKH: kênh, giờ làm việc (T2–T7, 9h–21h) | P0 |
| HLP-05 | Bảng size theo nhóm (Nam, Nữ, Thiếu niên, Trẻ em, Sơ sinh) | P0 |
| HLP-06 | Trợ lý AI trả lời câu hỏi dựa trên bài trợ giúp (RAG), có trích nguồn, chuyển sang người khi không chắc | P2 (M10) |
| HLP-07 | Trang tĩnh: Giới thiệu, Tuyển dụng, Bảo mật, Điều khoản, Sitemap | P0 |

### 2.19 Pháp lý, SEO, analytics, tiện ích

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| LEG-01 | Footer hiện thông tin doanh nghiệp (tên, MST, địa chỉ, SĐT) và logo đã đăng ký với Bộ Công Thương | P0 |
| LEG-02 | Trang chính sách công khai: đổi trả, vận chuyển, thanh toán, bảo mật, xử lý khiếu nại | P0 |
| LEG-03 | Xử lý dữ liệu cá nhân theo Luật Bảo vệ dữ liệu cá nhân 2025: chính sách công bố mục đích; thu đồng ý rõ ràng (CHK-07, NAV-11); kênh liên hệ để rút lại đồng ý hoặc xóa dữ liệu (tự phục vụ ở ACC-04/05) | P0 |
| LEG-04 | Lưu nhật ký đồng ý (ai, đồng ý gì, lúc nào, phiên bản chính sách) | P1 |
| SEO-01 | Article ngừng bán: trả trang "Không còn bán" kèm gợi ý (HTTP 200) trong 90 ngày, sau đó 301 về danh mục | P1 |
| SEO-02 | sitemap.xml, robots.txt, canonical, thẻ meta OG | P0 |
| ANA-01 | Gửi sự kiện funnel: `view_item_list`, `view_item`, `add_to_cart`, `begin_checkout`, `purchase` | P1 |
| ANA-02 | Chỉ gửi analytics khi khách đã đồng ý cookie phân tích | P1 |
| UTL-01 | Trang 404 + link về trang chủ + carousel "Bán chạy" | P0 |
| UTL-02 | Đa ngôn ngữ (vi/en) | P2 |

### 2.20 Back-office (Quản trị)

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| ADM-01 | Sản phẩm: ProductModel → Article → SellableUnit; thuộc tính, ảnh, mô tả, thông số, dòng, badge, `PromotionExcluded`; trạng thái DRAFT → PUBLISHED → ARCHIVED | P0 |
| ADM-02 | Danh mục cây (tối đa 4 cấp), bộ sưu tập; gán sản phẩm thủ công | P0 |
| ADM-03 | Tồn kho: nhập, điều chỉnh (bắt buộc ghi lý do), xem `onHand` / `reserved` / `available` | P0 |
| ADM-04 | Giá và lịch giá sale | P0 |
| ADM-05 | Đơn hàng: tìm, xem, hủy, xác nhận, tạo vận đơn, xử lý trả hàng, QA, hoàn tiền | P0 |
| ADM-06 | Khuyến mãi và voucher (tạo, tạm dừng, xem số lượt đã dùng) | P0 |
| ADM-07 | Duyệt review | P1 |
| ADM-08 | CMS: banner, khối trang chủ, menu, FAQ, trang tĩnh | P1 |
| ADM-09 | Hội viên: điều chỉnh điểm thủ công (bắt buộc ghi lý do) | P1 |
| ADM-10 | Phân quyền RBAC (Merchandiser, OrderOps, CS, Admin); audit log mọi thao tác ghi | P1 |
| ADM-11 | Báo cáo: doanh thu, số đơn, AOV, sản phẩm bán chạy, tỉ lệ trả | P1 |
| ADM-12 | Import/export sản phẩm và tồn kho bằng CSV (báo lỗi theo từng dòng) | P1 |
| ADM-13 | Quản lý ảnh: upload, tự tạo nhiều kích thước, lưu trên object storage + CDN | P1 |
| ADM-15 | Trang quản trị và API `/admin` chỉ cho tài khoản vai trò `ADMIN`; trước khi có đăng nhập (M2–M3) thì chặn bằng Nginx basic auth | P0 |
| ADM-14 | Trợ lý AI viết mô tả sản phẩm và SEO meta từ thông số (người duyệt trước khi đăng) | P2 (M11) |

---

## 3. User story & Acceptance Criteria (luồng cốt lõi P0)

> Định dạng: *Là… tôi muốn… để…* + AC dạng Given–When–Then. Đây là căn cứ để viết test nghiệm thu.
> Mã lỗi theo quy ước `<MODULE>_<TÌNH_HUỐNG>` của module trả lỗi cho client ([API-GUIDELINES §4](../api/API-GUIDELINES.md)); lỗi của module khác được dịch qua anti-corruption layer (ví dụ hết hàng ở inventory → `ORDERING_OUT_OF_STOCK`).

### US-01 — Thêm vào giỏ (PDP-09, CART-10)
*Là khách, tôi muốn thêm một size vào giỏ để mua sau.*
- **AC1** Given Article B75806 size 8 UK (Sku `B75806-080`) còn `available = 3`; When tôi thêm 1 đôi; Then giỏ có 1 dòng `B75806-080` × 1 và badge giỏ = 1.
- **AC2** Given giỏ đang có `B75806-080` × 5; When tôi thêm 1 đôi nữa; Then hệ thống từ chối với mã `SHOPPING_CART_QUANTITY_LIMIT_EXCEEDED`, giỏ giữ nguyên.
- **AC3** Given size 8 UK có `available = 0`; When tôi thêm; Then báo `SHOPPING_OUT_OF_STOCK`.
- **AC4** Given tôi chưa chọn size; When bấm "Thêm vào giỏ"; Then hiện "Vui lòng chọn size", không gọi API.

### US-02 — Áp voucher (CART-04, PRM-02, PRM-03)
*Là khách, tôi muốn nhập mã giảm giá để được giảm tiền.*

| Ví dụ | Giỏ | Voucher | Kết quả |
|---|---|---|---|
| E1 | 2.000.000₫ | WELCOME10: 10%, trần 300.000₫, đơn tối thiểu 1.000.000₫ | Giảm 200.000₫ |
| E2 | 5.000.000₫ | WELCOME10 | Giảm 300.000₫ (chạm trần) |
| E3 | 900.000₫ | WELCOME10 | `PROMOTION_MIN_ORDER_NOT_MET` |
| E4 | 1.500.000₫ gồm 1 đôi Samba 1.200.000₫ có cờ `PromotionExcluded` | WELCOME10 | Tính trên phần được áp dụng = 300.000₫ → chưa đạt tối thiểu → `PROMOTION_MIN_ORDER_NOT_MET` |
| E5 | 2.000.000₫ | Voucher đã hết hạn lúc 23:59:59 hôm qua | `PROMOTION_VOUCHER_EXPIRED` |
| E6 | 2.000.000₫ | Voucher giới hạn 1 lần/khách, khách đã dùng | `PROMOTION_VOUCHER_ALREADY_USED` |

### US-03 — Đặt hàng COD (CHK-04, CHK-09, BR-02, BR-04)
*Là khách, tôi muốn đặt hàng và trả tiền khi nhận để không phải thanh toán online.*
- **AC1** Given giỏ 1.600.000₫ và địa chỉ hợp lệ; When đặt đơn COD; Then tạo đơn `CONFIRMED`, phí ship = 0, tồn kho được chốt ngay (`onHand` giảm, `reserved` không đổi), email xác nhận được gửi.
- **AC2** Given giỏ 1.599.000₫; Then phí ship = 70.000₫, tổng = 1.669.000₫.
- **AC3** Given tổng (sau giảm giá, gồm phí ship) = 5.000.001₫; Then phương thức COD bị tắt, kèm lý do.
- **AC4** Given request đặt hàng với idempotency key K đã thành công trước đó; When gửi lại K; Then trả về **đúng đơn cũ**, không tạo đơn mới.
- **AC5** Given giữa lúc xem giỏ và lúc đặt, size 8 UK bị người khác mua hết; When đặt; Then báo `ORDERING_OUT_OF_STOCK` kèm danh sách dòng lỗi, không tạo đơn.

### US-04 — Thanh toán VNPay (PAY-01..03, BR-13)
- **AC1** When đặt đơn chọn VNPay; Then đơn ở trạng thái `PENDING_PAYMENT`, tồn kho bị **giữ** (`reserved` tăng) trong 15 phút, khách được chuyển sang cổng.
- **AC2** Given IPN thành công, chữ ký hợp lệ, số tiền khớp; Then đơn `CONFIRMED`, reservation được chốt (`onHand` giảm, `reserved` giảm).
- **AC3** Given IPN trùng lần 2; Then trả "đã xử lý", trạng thái đơn không đổi.
- **AC4** Given IPN có số tiền ≠ tổng đơn; Then từ chối, đánh dấu đơn để kiểm tra, cảnh báo.
- **AC5** Given 15 phút không có IPN; When truy vấn cổng (PAY-04) trả về chưa thanh toán; Then đơn chuyển `CANCELLED`, tồn kho được nhả. Nếu cổng trả về đã thanh toán thì xử lý như AC2.
- **AC6** Given đơn đã `CANCELLED` do quá hạn; When IPN thành công đến muộn; Then ghi nhận thanh toán, tự tạo `Refund` toàn phần, đơn giữ `CANCELLED`.

### US-05 — Không bán vượt (G2, NFR-03)
- **AC1** Given SKU X có `available = 1`; When 100 request đặt hàng X đến **đồng thời**; Then đúng 1 đơn thành công, 99 request nhận `ORDERING_OUT_OF_STOCK`, và `available` cuối cùng = 0 (không âm).

### US-06 — Trả hàng (ORD-07..10, BR-05)
- **AC1** Given đơn giao xong lúc 01/12 10:00 (giờ VN); When tạo yêu cầu trả lúc 31/12 09:59; Then được chấp nhận. Lúc 31/12 10:01 thì báo `ORDERING_RETURN_WINDOW_EXPIRED`.
- **AC2** Given dòng đơn đã có yêu cầu trả đang xử lý; When tạo yêu cầu khác cho cùng dòng; Then báo `ORDERING_RETURN_ALREADY_REQUESTED`.
- **AC3** Given QA duyệt; Then tạo `Refund` bằng giá đã trả của dòng đó (sau phân bổ giảm giá); trả COD thì yêu cầu khách nhập tài khoản ngân hàng.

### US-07 — Tìm kiếm có gợi ý (SRCH-02, SRCH-04)
- **AC1** When gõ "sam"; Then trong < 100 ms trả tối đa 10 gợi ý bắt đầu bằng "sam", xếp theo độ phổ biến.
- **AC2** When gõ "giay chay"; Then kết quả giống hệt khi gõ "Giày chạy".

---

## 4. Quy tắc nghiệp vụ (viết theo mẫu EARS)

### 4.1 Giá, phí, thanh toán
| ID | Quy tắc |
|---|---|
| BR-01 | Hệ thống phải lưu mọi số tiền là **số nguyên đồng VND** (không có phần lẻ) và hiển thị dạng `2.900.000₫`. |
| BR-02 | Khi tạm tính sau giảm giá **≥ 1.600.000₫**, hoặc khách là hội viên (từ M6), hệ thống phải tính phí ship = 0; ngược lại phí = **70.000₫**. Ví dụ biên: 1.600.000₫ → 0₫; 1.599.999₫ → 70.000₫. |
| BR-03 | Hệ thống phải hiển thị thời gian giao dự kiến là **5–12 ngày làm việc** (T2–T7, trừ ngày lễ). |
| BR-04 | Nếu tổng thanh toán > **5.000.000₫**, thì hệ thống phải không cho chọn COD. |
| BR-13 | Khi đơn thanh toán online được tạo, hệ thống phải giữ tồn kho **15 phút**; hết thời gian mà chưa thanh toán thì phải hủy đơn và nhả tồn kho. |
| BR-14 | Giá sale theo % phải được **làm tròn xuống đến 1.000₫** (2.900.000 × 0,7 = 2.030.000₫). Giảm giá của voucher được phân bổ cho từng dòng theo tỉ lệ giá trị dòng; phần dư do làm tròn dồn vào dòng có giá trị lớn nhất. |
| BR-15 | Hệ thống phải chụp lại (snapshot) giá, tên, ảnh, size vào `OrderLine` lúc đặt hàng; về sau giá sản phẩm thay đổi cũng không làm thay đổi đơn đã đặt. |

### 4.2 Khuyến mãi
| ID | Quy tắc |
|---|---|
| BR-10 | Nếu Article có cờ `PromotionExcluded`, thì hệ thống phải loại dòng đó khỏi phần tiền được giảm và khỏi giá trị dùng để kiểm điều kiện tối thiểu của voucher. |
| BR-12 | Khi một hội viên mới đăng ký, hệ thống phải phát 1 voucher 10% (trần 300.000₫) cho đơn đầu tiên, hạn 30 ngày. |
| BR-16 | Lượt dùng voucher phải được tính khi đơn được tạo, và phải được hoàn lại khi **toàn bộ** đơn bị hủy trước khi giao. |
| BR-17 | Khi trả một phần đơn, nếu phần còn lại không còn đạt giá trị tối thiểu của voucher, thì số tiền hoàn phải trừ đi phần giảm giá đã phân bổ cho các dòng còn lại. |

### 4.3 Vòng đời đơn hàng
```
PENDING_PAYMENT ──(thanh toán OK)──► CONFIRMED ──► PROCESSING ──► SHIPPED ──► DELIVERED ──► (COMPLETED sau 30 ngày)
      │   (COD tạo thẳng CONFIRMED)       │              │             │
      └──(quá hạn / lỗi)──► CANCELLED ◄────┴──(khách hủy, chỉ trước PROCESSING)
                                                          └──(giao thất bại)──► RETURNED_TO_SENDER
```
| ID | Quy tắc |
|---|---|
| BR-05 | Khách chỉ được tạo yêu cầu trả hàng trong khi đơn `DELIVERED` và chưa quá **30 ngày** kể từ khi nhận gói hàng cuối cùng. |
| BR-06 | Kiểm định hàng trả phải xong trong ≤ **14 ngày làm việc**; hoàn tiền phải được gửi đi trong ≤ 3 ngày làm việc sau khi duyệt. |
| BR-07 | Nếu hàng trả hư hỏng do khách sử dụng sai hoặc sơ suất, hoặc thiếu hộp/tem, thì yêu cầu phải bị từ chối và hàng phải được gửi trả lại cho khách. |
| BR-11 | Hệ thống phải cho phép hủy hoặc trả **từng dòng đơn**; chỉ hoàn tiền cho dòng bị hủy hoặc trả. |
| BR-18 | Chuyển trạng thái không có trong sơ đồ (ví dụ `SHIPPED → CANCELLED`) phải bị từ chối với `ORDERING_INVALID_TRANSITION`. |

### 4.4 Tồn kho
| ID | Quy tắc |
|---|---|
| BR-19 | Hệ thống phải luôn giữ `0 ≤ reserved ≤ onHand` và `available = onHand − reserved`. |
| BR-20 | Mọi thay đổi tồn kho phải được ghi vào sổ biến động (ai, lúc nào, lý do, số lượng trước và sau). |

### 4.5 Hội viên (M6)
| ID | Quy tắc |
|---|---|
| BR-08 | Khi đơn `DELIVERED`, hệ thống phải cộng **1 điểm cho mỗi 10.000₫** đã thanh toán (không tính phí ship). Khi yêu cầu trả được duyệt, hệ thống phải trừ điểm tương ứng. |
| BR-09 | Hạng được tính lại sau mỗi bút toán điểm theo ngưỡng 0 / 1.000 / 4.000 / 12.000. |

---

## 5. Yêu cầu phi chức năng (có số đo)

### 5.1 Ước lượng tải (back-of-the-envelope, bài G9.06)
- Ngày thường: 20.000 lượt truy cập/ngày × 8 trang ≈ 160.000 request đọc/ngày → trung bình ~2 rps, giờ cao điểm ×10 ≈ **20–50 rps**.
- Đợt sale: ×20 → **1.000 rps đọc** ≈ 125 phiên mới/giây (8 trang mỗi phiên); tỉ lệ chuyển đổi 3% → ~**4 đơn/giây**. Thiết kế cho đỉnh **30 đơn/giây** (hệ số an toàn ~8 lần, bao gồm cả release).
- Release: **2.000 người** tranh **200 đôi** trong 60 giây đầu.
- Dữ liệu: 3.000 sellable unit (seed); thiết kế cho tới 150.000. Đơn hàng: 500/ngày → khoảng 180.000/năm.

| ID | Hạng mục | Yêu cầu đo được |
|---|---|---|
| NFR-01 | Hiệu năng đọc | p95 < 200 ms, p99 < 500 ms cho API PLP/PDP/tìm kiếm ở 1.000 rps |
| NFR-02 | Hiệu năng ghi | p95 < 800 ms cho "đặt đơn" (không tính thời gian chờ cổng thanh toán) ở 30 đơn/giây |
| NFR-03 | Nhất quán | 0 đơn bán vượt tồn kho trong load test release; 0 đơn trùng khi retry |
| NFR-04 | Khả dụng | SLO 99.5% request checkout thành công (không phải lỗi 5xx) mỗi 30 ngày; trang PDP vẫn phục vụ được khi module review hoặc gợi ý bị lỗi |
| NFR-05 | Phục hồi | RPO ≤ 15 phút, RTO ≤ 1 giờ |
| NFR-06 | Bảo mật | OWASP ASVS L1; mật khẩu dùng Argon2id/BCrypt; access token sống 15 phút + refresh token xoay vòng; rate limit đăng nhập 5 lần/phút/IP; không lưu dữ liệu thẻ |
| NFR-07 | Quyền riêng tư | PII (SĐT, địa chỉ, tài khoản ngân hàng) được mã hóa khi lưu trữ; log không chứa PII; xóa dữ liệu theo yêu cầu trong ≤ 72 giờ |
| NFR-08 | Frontend | LCP < 2,5 s, CLS < 0,1 trên 4G; ảnh WebP/AVIF qua CDN |
| NFR-09 | A11y | WCAG 2.1 AA cho luồng mua hàng |
| NFR-10 | Quan sát | 100% request có trace ID; log JSON; dashboard RED (Rate, Errors, Duration) cho mỗi module; cảnh báo khi SLO burn rate > 2 |
| NFR-11 | Chất lượng | Domain: line coverage ≥ 90%, mutation score ≥ 75%; mỗi adapter có ≥ 1 test tích hợp với DB thật; ArchUnit xanh |
| NFR-12 | Khả năng thay đổi | Thêm một cổng thanh toán mới chỉ cần thêm adapter + cấu hình, không sửa `domain` và `application` của ordering |
| NFR-13 | Triển khai | Build + test < 10 phút; deploy không có downtime; rollback < 5 phút |

---

## 6. Ma trận ưu tiên theo mốc (tóm tắt)

| Mốc | Nhóm yêu cầu chính |
|---|---|
| M1 | NAV-01..09 (header, menu, footer) chạy ở máy qua Nginx (Docker Compose); staging có từ M5 |
| M2 | HOME, PLP, PDP, SRCH, REV (đọc), outlet, admin sản phẩm |
| M3 | CART, WISH, PRM (voucher); BR-02, 10, 14; US-01, US-02 |
| M4 | ACC-01..03, 06; CHK; ORD (đặt, xem, hủy); ADM-03, ADM-15; gộp giỏ/wishlist khi đăng nhập (CART-08, WISH-02); BR-04, 13, 15, 18..20; US-03, US-05 |
| M5 | PAY-01..04 (COD + VNPay), tra đơn, trả hàng, email giao dịch (ORD-13), HLP, LEG-01..03, SEO-02, NAV-11; US-04, US-06 → go-live |
| M6 | ORD-04 GHN thật, ORD-12, LOY-*, email qua message broker |
| M7 | ACC-04, ACC-05, ACC-07 (Google), ADM-10 (RBAC + audit), LEG-04, NFR-06/07 |
| M8 | REL-03, SRCH-05, NFR-01/03 ở tải cao |
| M10–M11 | SRCH-08, REV-03, REV-08, HLP-06, ADM-14 (AI) |

---

## 7. Rủi ro

| # | Rủi ro | Khả năng | Ảnh hưởng | Giảm thiểu |
|---|---|---|---|---|
| R1 | Bán vượt tồn kho khi tải cao | Trung bình | Cao | Atomic update / optimistic lock + load test US-05 |
| R2 | Mất IPN, tiền đã trừ nhưng đơn bị hủy | Trung bình | Cao | Truy vấn cổng (PAY-04), đối soát (PAY-05) |
| R3 | Phạm vi phình to vì mục tiêu "giống adidas" | Cao | Trung bình | Ưu tiên P0/P1/P2, mục ngoài phạm vi, mốc có Definition of Done |
| R4 | Làm kiến trúc quá tay (over-engineering) | Cao | Trung bình | Nguyên tắc "lõi trước, khi cần mới thêm" (CODE-STRUCTURE §12); mỗi kỹ thuật phải có yêu cầu đòi hỏi |
| R5 | Vi phạm thương hiệu, bản quyền ảnh | Thấp | Cao | Tên riêng, ảnh có giấy phép |
| R6 | Lộ dữ liệu cá nhân | Thấp | Cao | NFR-06/07, threat model ở M7 |

## 8. Lịch sử thay đổi
- **1.3** (09/12/2026): §6 sửa M1 từ "chạy trên staging" thành "chạy ở máy qua Nginx" cho khớp ROADMAP (CD và staging bắt đầu ở M5, G6.02).
- **1.2** (09/12/2026): ma trận mốc §6 theo roadmap mới (mỗi mốc là một lát cắt dọc có cả backend và frontend); sửa ước lượng tải §5.1 (~4 đơn/giây thực tế, thiết kế cho 30); tách đăng nhập Google thành ACC-07 (P1); ACC-04, ADM-10 xuống P1, thêm ADM-15 (P0) cho quản trị ở MVP; PAY-04 lên P0 kèm US-04 AC6 (IPN đến muộn); đổi mã hóa đơn INV → EINV để không nhầm với Inventory; thống nhất size ví dụ theo UK.
- **1.1** (09/12/2026): bổ sung theo [BA-REVIEW.md](BA-REVIEW.md) (F01–F24); sửa mô hình địa chỉ 2 cấp; thêm PAY, INV (nay là EINV), LEG, SEO, ANA; chốt Q1–Q10; tách phần thiết kế sang ARCHITECTURE.md.
- **1.0** (09/12/2026): bản kiểm kê tính năng đầu tiên.
