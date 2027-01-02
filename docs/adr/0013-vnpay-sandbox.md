# ADR-0013: Thanh toán online qua VNPay (sandbox), thay cổng giả lập

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-23
- **Story:** PAY-02 (URL thanh toán), PAY-03 (IPN), PAY-04 (đối soát)
- **Thay thế:** [ADR-0012](0012-cong-thanh-toan-gia-lap.md)

## Bối cảnh

ADR-0012 chọn tự viết một cổng giả lập (`apps/mock-gateway`). Trước khi viết code cổng, chủ dự án quyết định đưa một cổng thật vào: shop phải nói chuyện với một cổng có thật ở Việt Nam, không phải bản mô phỏng.

Ràng buộc:

- Chưa có pháp nhân, chưa có hợp đồng với cổng nào. Không được trừ tiền thật khi thử.
- Test trên CI không được phụ thuộc mạng ra ngoài hay trang của bên thứ ba.
- NFR-12 đòi gửi trùng, gửi đảo thứ tự, lặp 20 lần, việc mà không cổng thật nào cho ép được.
- Trang quay về không bao giờ được tin là đã trả (BR-15).

## Các lựa chọn đã cân nhắc

1. **VNPay, môi trường sandbox** (API 2.1.0).
   - (+) Đăng ký sandbox miễn phí; có thẻ test cho thành công, thất bại, huỷ; không có tiền thật.
   - (+) Đủ ba bước của một cổng: URL ký, IPN, API tra cứu (`querydr`).
   - (+) Cổng phổ biến nhất ở Việt Nam.
   - (−) Lên production cần hợp đồng doanh nghiệp.
2. **PayOS** (chuyển khoản VietQR).
   - (+) Thu tiền thật được ngay, khách quét QR quen thuộc.
   - (−) Mỗi lần thử là một lần chuyển tiền thật.
   - (−) Hầu như chỉ báo "đã trả", khó thử các kịch bản lỗi.
   - (−) Link do server gọi API tạo, nên đặt hàng phải gọi ra ngoài.
3. **SePay** (chuyển khoản VietQR, báo có qua webhook; xét ngày 2027-01-03).
   - (+) Đăng ký nhanh, không cần hợp đồng doanh nghiệp; API gọi được từ VPS.
   - (−) Chỉ báo tiền vào tài khoản: khách chuyển thiếu, thừa, sai nội dung thì cửa hàng tự khớp với đơn.
   - (−) Hoàn tiền là một lần chuyển khoản riêng, không gắn với giao dịch gốc.
   - (−) Bỏ luồng ký URL, IPN và tra cứu, là phần dự án muốn làm.
4. **Giữ cổng giả lập** (ADR-0012).
   - (−) Không phải tích hợp thật, trái mục tiêu của chủ dự án.

## Quyết định

Chọn 1, VNPay sandbox, API 2.1.0. Chủ dự án chọn ngày 2026-12-23.

**URL thanh toán (PAY-02).**

- Trỏ tới `VNPAY_PAYMENT_URL` (sandbox: `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`).
- Tham số:
  - `vnp_Version=2.1.0`, `vnp_Command=pay`, `vnp_TmnCode`, `vnp_CurrCode=VND`, `vnp_Locale=vn`;
  - `vnp_Amount` là `total × 100`;
  - `vnp_TxnRef` là id giao dịch (bảng `payments`), viết liền không gạch;
  - `vnp_OrderInfo` là "Thanh toan don {mã đơn}", không dấu, vì VNPay đòi;
  - `vnp_OrderType=other`, `vnp_ReturnUrl`;
  - `vnp_IpAddr` là IP của khách;
  - `vnp_CreateDate` là lúc tạo giao dịch, `vnp_ExpireDate` là lúc đặt cộng `PAYMENT_TTL` (BR-14). Cả hai dạng `yyyyMMddHHmmss`, giờ Việt Nam.
- `vnp_SecureHash` là HMAC-SHA512 hex với khoá `VNPAY_HASH_SECRET`. Chuỗi được ký gồm các tham số `vnp_*` xếp theo tên, giá trị mã hoá URL (khoảng trắng thành `+`), nối bằng `&`, đúng như code mẫu của VNPay.
- URL tính lại được từ giao dịch: không lưu.

**IPN (PAY-03).**

- VNPay gọi `GET /api/v1/payments/vnpay/ipn?vnp_…`. URL này khai với VNPay ở trang quản trị merchant và phải gọi được từ Internet.
- API luôn trả HTTP 200, body `{ "RspCode", "Message" }` theo VNPay:
  - `97`: sai chữ ký;
  - `01`: không có giao dịch;
  - `04`: số tiền lệch (BR-16);
  - `02`: giao dịch đã xử lý, nên IPN trùng chỉ được xử lý một lần (FR-PAY-03);
  - `00`: đã ghi nhận;
  - `99`: thiếu mã kết quả.
- Thành công khi `vnp_ResponseCode = 00` và `vnp_TransactionStatus = 00`; mọi kết quả khác là thất bại (khách huỷ là mã `24`).
- IPN của VNPay không có thời điểm ký. Vì vậy FR-PAY-02 bỏ yêu cầu "lệch quá 5 phút": gửi lại một IPN cũ không đổi được gì, vì mỗi giao dịch chỉ đi theo máy trạng thái ở SRS mục 3.2.

**Đối soát (PAY-04).** Gọi `querydr` (`POST VNPAY_API_URL`), ký HMAC-SHA512 trên các trường nối bằng `|` theo tài liệu VNPay. Kết quả áp dụng như một IPN. VNPay hỏng 5 lần liên tiếp thì worker ngừng hỏi 5 phút (ngắt mạch), rồi thử lại một lần.

Mã trả lời của `querydr` (thử trên sandbox và đối chiếu tài liệu, 2027-01): `00` tra được; `91` không có giao dịch; `94` hỏi lại trong vòng 5 phút; `02`, `03`, `97` sai mã website, dữ liệu, chữ ký; `99` lỗi khác. Trạng thái giao dịch: `00` thành công, `01` chưa xong, `02` lỗi, `04` giao dịch đảo và `07` nghi gian lận (khách đã bị trừ tiền), `05`, `06`, `09` đang hoàn. VNPay **không ký** các phản hồi lỗi, nên chỉ phản hồi `00` bị đòi chữ ký; mã lạ thì để người xem, không đoán.

**Test.**

- CI không bao giờ gọi VNPay. Integration test và E2E tự dựng IPN ký bằng khoá test theo đúng định dạng trên: đúng, sai chữ ký, trùng 10 lần song song, đảo thứ tự (NFR-12). Một test kiểm `paymentUrl` có đủ tham số và chữ ký tính lại được.
- Chạy thử thật qua sandbox thì làm tay, theo runbook trong 08:
  - chủ dự án đăng ký sandbox, đặt `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET` vào `.env`;
  - mở tunnel (`cloudflared`) cho URL IPN trên máy dev;
  - thanh toán bằng thẻ test.

## Hệ quả

- (+) Luồng thanh toán là luồng thật của VNPay. Lên production chỉ phải đổi URL và khoá sau khi có hợp đồng.
- (+) Không phải dựng và bảo trì một app cổng riêng.
- (−) Thử thật cần tunnel trên máy dev, và cần khoá sandbox của chủ dự án. Trên CI chỉ có IPN tự dựng, nên một thay đổi định dạng phía VNPay chỉ lộ ra khi chạy tay.
- (−) `paymentUrl` của PAY-01 (theo ADR-0012) phải viết lại theo VNPay ở PAY-02.
- **Xem lại khi:** có hợp đồng VNPay production, hoặc cần thêm cổng thứ hai (MoMo, ZaloPay). Khi đó tách phần riêng của VNPay ra sau một interface cổng thanh toán.
