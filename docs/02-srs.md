# SRS: Đặc tả yêu cầu Stride, bản 1

| Trạng thái | Phiên bản | Cập nhật | Nguồn |
|---|---|---|---|
| Đã duyệt | 0.5 | 2026-12-23 | [01. PRD](01-prd.md) v0.3 |

## 1. Quy ước

- **phải**: bắt buộc. Không đạt thì story chưa xong. **nên**: khuyến nghị mạnh, bỏ qua phải ghi lý do trong PR. **có thể**: tuỳ chọn.
- Câu yêu cầu viết theo mẫu **EARS**: *Hệ thống phải…* / *Khi…* / *Trong khi…* / *Nếu… thì…*.
- Mỗi yêu cầu có ID cố định, **không đánh số lại**. Yêu cầu bị bỏ thì gạch đi và ghi lý do, không xoá.
- Mã lỗi trong ngoặc, ví dụ `OUT_OF_STOCK`, là giá trị trường `code` trong phản hồi lỗi ([05. API](05-api.md#3-phản-hồi-lỗi)).
- Thuật ngữ: [glossary.md](glossary.md).

## 2. Mô hình nghiệp vụ tóm tắt

```
Product (mẫu: "Stride Pace Runner 2")
 ├─ gender: MEN | WOMEN | KIDS | UNISEX
 ├─ category: một nút trong cây danh mục, thường là nút lá (Giày › Chạy bộ)
 ├─ sports: nhiều môn (Chạy bộ, Gym)
 └─ Colorway (phối màu, mã style "SR2-001")   ← có giá, giá sale, ảnh
     └─ Sku (size "42")                        ← có tồn kho
```

Khách **mua SKU**, không mua Product. Trên trang danh sách của web, **mỗi thẻ là một Product**, hiện phối màu khớp bộ lọc đứng đầu kèm ảnh nhỏ các màu.

## 3. Luật nghiệp vụ (Business Rules)

| ID | Luật |
|---|---|
| BR-01 | Mọi số tiền là **số nguyên VND**, không có phần lẻ ([ADR-0004](adr/0004-tien-la-so-nguyen-vnd.md)). |
| BR-02 | Giá bán của một Colorway là `salePrice` nếu có, ngược lại là `price`. Nếu có `salePrice` thì phải thoả `0 < salePrice < price`. |
| BR-03 | Tồn kho của SKU là số nguyên ≥ 0 tại **mọi thời điểm**. |
| BR-04 | Tồn kho bị trừ **khi đơn được tạo**. Thêm vào giỏ **không** giữ hàng. |
| BR-05 | Một đơn được tạo khi **mọi** dòng đều đủ hàng, nếu không thì không tạo gì (all-or-nothing). |
| BR-06 | Giá trong đơn là giá **tại thời điểm đặt**, do server tính. Nếu tổng server tính khác tổng khách đã thấy (`expectedTotal`) thì không tạo đơn. |
| BR-07 | Phí giao hàng theo cách giao khách chọn: giao tiêu chuẩn **miễn phí**, giao nhanh **40.000₫**. Hai con số là cấu hình, không viết cứng trong code. Giỏ rỗng thì không có phí. |
| BR-08 | Khách chỉ được huỷ đơn của chính mình, khi đơn ở trạng thái `PENDING`. |
| BR-09 | Khi một đơn chuyển sang `CANCELLED`, toàn bộ số lượng trong đơn được cộng trả về đúng SKU, trong **cùng một transaction** với việc đổi trạng thái. Riêng giao thất bại (`SHIPPING → CANCELLED`), nhân viên có thể ghi hàng mất hay hỏng: không cộng lại, và ghi nhật ký. |
| BR-10 | Mỗi dòng (SKU) trong giỏ và trong đơn có số lượng từ 1 tới 5. Mỗi giỏ có tối đa 20 dòng. |
| BR-11 | Đơn lưu **bản chụp** (snapshot) của tên sản phẩm, phối màu, size, mã style, ảnh, đơn giá. Sửa sản phẩm sau đó không làm đổi đơn cũ. |
| BR-12 | Với đơn COD, `paymentStatus` chuyển `UNPAID → PAID` khi đơn chuyển sang `DELIVERED`. |
| BR-13 | Sản phẩm, phối màu hoặc size (SKU) `isActive = false` không hiện với khách và không đặt được, nhưng đơn cũ vẫn xem được. |
| BR-14 | Đơn thanh toán online (`ONLINE`) chưa trả sau **15 phút** kể từ lúc tạo thì bị hệ thống huỷ và trả kho (BR-09). Thời hạn là cấu hình. Trước khi huỷ phải hỏi cổng lần cuối (FR-PAY-07). |
| BR-15 | Chỉ thông báo có chữ ký hợp lệ từ cổng thanh toán (webhook), hoặc kết quả hệ thống tự tra cứu ở cổng (đối soát), mới được đổi trạng thái thanh toán. Trang cổng chuyển khách quay về chỉ để hiển thị, không bao giờ được tin là đã trả. Ngoại lệ duy nhất: giao dịch cổng đang nghi ngờ thì nhân viên ghi kết quả sau khi kiểm ở trang của cổng (FR-PAY-09). |
| BR-16 | Số tiền cổng báo đã thu phải bằng đúng `total` của đơn. Khác thì không ghi nhận, giao dịch giữ nguyên trạng thái và ghi log `warn`. |
| BR-17 | Nếu tiền về sau khi đơn đã huỷ (khách tự huỷ, hoặc thông báo tới trễ hơn hạn ở BR-14), thì hệ thống vẫn ghi nhận đã trả (`paymentStatus = PAID`), đơn giữ `CANCELLED`, và nhân viên thấy đơn trong danh sách **cần hoàn tiền**. Hoàn tiền làm tay ở cổng rồi ghi nhận; chưa gọi API hoàn tiền. |
| BR-18 | Đơn `ONLINE` chỉ được xác nhận (`PENDING → CONFIRMED`) khi đã trả (`paymentStatus = PAID`). Đơn COD giữ nguyên BR-12. |
| BR-19 | Khách chỉ được đánh giá một sản phẩm khi có ít nhất một đơn **`DELIVERED`** của chính mình chứa một SKU của sản phẩm đó. |
| BR-20 | Mỗi khách có tối đa **một** đánh giá cho một sản phẩm; gửi lại thì sửa đánh giá cũ. Số sao là số nguyên 1 → 5; nhận xét không bắt buộc, tối đa 2.000 ký tự, chỉ là văn bản (không HTML). |
| BR-21 | Điểm trung bình và số đánh giá của sản phẩm chỉ tính các đánh giá **đang hiện**. Nhân viên ẩn được đánh giá vi phạm; đánh giá bị ẩn không hiện với khách nào khác, kể cả trong điểm trung bình, và người viết không xoá được (nếu xoá được thì viết lại sẽ hiện trở lại). |
| BR-22 | Danh sách yêu thích của một khách có tối đa 100 sản phẩm. Sản phẩm ngừng bán (BR-13) vẫn nằm trong danh sách nhưng không hiện với khách, và hiện lại khi bán tiếp. |
| BR-23 | Có hai cách giao: tiêu chuẩn (`STANDARD`, 2–4 ngày, mặc định) và nhanh (`EXPRESS`, 1–2 ngày). Đơn lưu cách giao đã chọn. |
| BR-24 | Mã giảm giá giảm **1–90% tiền hàng** (không giảm phí giao), làm tròn xuống đồng. Một đơn một mã. Mã có hạn dùng, giới hạn tổng số lượt, giới hạn lượt mỗi khách (để trống là không giới hạn; tính các đơn chưa huỷ) và bật hoặc tắt được. Đơn huỷ thì trả lại lượt. |
| BR-25 | Doanh thu là tiền hàng trừ giảm giá (không gồm phí giao) của đơn **`DELIVERED`**, tính vào ngày giao, trừ tiền đã hoàn do đổi trả, tính vào **ngày hoàn**; theo giờ Việt Nam. Kỳ trước bằng 0 hay âm thì không tính phần trăm. |
| BR-26 | Bán chạy của một phối màu là số món trong các đơn **`DELIVERED`** được giao trong 30 ngày gần nhất. |
| BR-27 | Đơn đã huỷ còn giữ tiền, hoặc đơn bị thu hai lần, là **cần hoàn tiền**. Nhân viên hoàn tay ở cổng rồi ghi nhận theo từng khoản thu (ai, lúc nào); một khoản không ghi hai lần. |
| BR-28 | Đổi trả trong **30 ngày** kể từ lúc giao; chọn món và số lượng kèm lý do; tổng số lượng ở các yêu cầu không bị từ chối không quá số đã mua. Tiền hoàn là giá các món trả trừ phần giảm giá chia theo tỷ lệ (làm tròn phần trừ lên), **không hoàn phí giao**. Đơn COD phải kèm ngân hàng, số và chủ tài khoản nhận tiền; chỉ người được ghi nhận hoàn tiền xem được. |
| BR-29 | Đơn COD trừ kho ngay và không tự huỷ, nên mỗi khách có tối đa **5 đơn COD đang `PENDING`**. Đơn `ONLINE` không tính vì tự huỷ khi quá hạn (BR-14). |
| BR-30 | Mỗi lần tồn kho đổi ghi một dòng vào sổ kho: đổi bao nhiêu, còn bao nhiêu, vì sao, đơn nào, ai. Tổng thay đổi của một size luôn bằng tồn hiện tại. |
| BR-31 | Số đã giữ của một size là số món trong các đơn `PENDING` và `CONFIRMED`: đặt đơn thì giữ, xuất kho hoặc huỷ thì thôi giữ. Hàng trên kệ bằng số bán được cộng số đã giữ. |

### 3.1. Máy trạng thái đơn hàng

```mermaid
stateDiagram-v2
    [*] --> PENDING: Khách đặt hàng
    PENDING --> CONFIRMED: Nhân viên xác nhận
    PENDING --> CANCELLED: Khách hoặc nhân viên huỷ; hệ thống huỷ đơn quá hạn thanh toán (BR-14)
    CONFIRMED --> SHIPPING: Nhân viên giao cho vận chuyển
    CONFIRMED --> CANCELLED: Nhân viên huỷ (kèm lý do)
    SHIPPING --> DELIVERED: Giao thành công
    SHIPPING --> CANCELLED: Giao thất bại (kèm lý do)
    DELIVERED --> [*]
    CANCELLED --> [*]
```

| Từ \ Tới | CONFIRMED | SHIPPING | DELIVERED | CANCELLED |
|---|---|---|---|---|
| PENDING | Nhân viên (đơn `ONLINE` phải đã trả, BR-18) | ✗ | ✗ | Khách, nhân viên, hệ thống (BR-14) |
| CONFIRMED | ✗ | Nhân viên | ✗ | Nhân viên |
| SHIPPING | ✗ | ✗ | Nhân viên | Nhân viên (giao thất bại, hàng đã về kho) |
| DELIVERED, CANCELLED | ✗ | ✗ | ✗ | ✗ |

Mọi ô ✗ là **chuyển không hợp lệ** (`INVALID_TRANSITION`).

### 3.2. Máy trạng thái giao dịch thanh toán

Mỗi lần khách bấm thanh toán online là một giao dịch (`payments`). Một đơn có thể có nhiều giao dịch (thanh toán lại sau khi lỗi), nhưng tại một thời điểm chỉ có tối đa một giao dịch `PENDING`.

| Từ \ Tới | SUCCEEDED | FAILED | EXPIRED |
|---|---|---|---|
| PENDING | Cổng báo thành công | Cổng báo thất bại | Hết hạn của đơn (BR-14), đơn bị huỷ, hoặc khách tạo giao dịch mới |
| EXPIRED | Tiền về trễ (BR-17) | Chỉ khi đang bị nghi: cổng hay nhân viên kết luận không thu | ✗ |
| SUCCEEDED, FAILED | ✗ | ✗ | ✗ |

Cổng báo **nghi ngờ** thì trạng thái đứng yên, giao dịch chỉ mang thêm dấu `suspectAt`; dấu này hết hiệu lực khi giao dịch tới `SUCCEEDED` hoặc `FAILED`.

Thông báo đòi một chuyển ✗ (ví dụ "thất bại" tới sau "thành công") thì bỏ qua, trả 200 cho cổng và ghi log `info`: cổng gửi lại không làm sai trạng thái.

### 3.3. Máy trạng thái yêu cầu đổi trả

| Từ | Tới | Ai |
|---|---|---|
| REQUESTED | APPROVED, REJECTED (kèm lý do) | Nhân viên |
| APPROVED | RECEIVED (cộng trả kho nếu hàng còn bán được), REJECTED (kèm lý do) | Nhân viên |
| RECEIVED | REFUNDED (nhân viên hoàn tiền tay rồi ghi nhận) | Nhân viên |

`REJECTED` và `REFUNDED` là trạng thái cuối. Chuyển khác → `INVALID_TRANSITION`.

## 4. Yêu cầu chức năng

### 4.1. Danh mục (CAT)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-CAT-01 | Hệ thống phải trả về cây danh mục (tối đa 3 tầng) kèm danh sách môn thể thao, để dựng menu. | US-01 |
| FR-CAT-02 | Khi khách mở một danh mục, hệ thống phải trả về các Colorway đang bán thuộc danh mục đó **và mọi danh mục con** của nó; web gộp mỗi Product một thẻ (`group=product`), phân trang và số đếm tính theo Product. | US-01 |
| FR-CAT-03 | Hệ thống phải cho lọc theo: giới tính, danh mục, môn, size, màu, khoảng giá (theo giá bán, BR-02), chỉ hàng sale. Các bộ lọc khác loại kết hợp bằng **VÀ**; nhiều giá trị trong cùng một bộ lọc kết hợp bằng **HOẶC**. | US-02 |
| FR-CAT-04 | Khi khách lọc theo size, hệ thống phải chỉ trả về Colorway có **ít nhất một SKU đúng size đó còn hàng**. | US-02 |
| FR-CAT-05 | Hệ thống phải cho sắp xếp theo: nổi bật (mặc định), mới nhất, giá tăng, giá giảm, bán chạy (BR-26); phân trang mặc định 24, tối đa 48 mục mỗi trang, kèm tổng số kết quả. | US-02 |
| FR-CAT-06 | Khi khách tìm với từ khoá dài 2–100 ký tự, hệ thống phải trả về Colorway có **đủ mọi từ** khách gõ trong tên sản phẩm, tên phối màu, mã style, danh mục, danh mục cha, giới tính hoặc môn, không phân biệt hoa thường và dấu; một từ khớp từ đầu một từ ("áo" không ra "cổ cao"). Trước khi so, hệ thống đổi từ đồng nghĩa ("quần đùi" → "quần short"), bỏ từ thừa ("màu"), hiểu "size 42" là size còn hàng, "dưới 500k" là giá bán, "nam", "nữ", "trẻ em" là giới tính (nam và nữ gồm cả unisex), "quần áo", "phụ kiện" là danh mục. Từ dài từ 5 chữ cái mà không Colorway nào có thì coi là gõ sai, nhận từ chỉ khác một chữ. Sắp mặc định: khớp tên sản phẩm trước, rồi đúng giới tính. | US-03 |
| FR-CAT-07 | Hệ thống phải trả về chi tiết sản phẩm gồm: mô tả, mọi phối màu đang bán (giá, ảnh theo thứ tự), mọi size của từng phối màu với trạng thái `IN_STOCK`, `LOW_STOCK` (1–3 cái) hoặc `OUT_OF_STOCK`. | US-04 |
| FR-CAT-08 | Hệ thống **không** được trả số tồn kho chính xác cho khách, chỉ trả trạng thái như ở FR-CAT-07. | US-04 |
| FR-CAT-09 | Mỗi thẻ sản phẩm phải có nhãn: *Mới* (phát hành ≤ 30 ngày), *Sale* (có giá sale, kèm % giảm làm tròn xuống), *Hết hàng* (mọi SKU hết hàng). | US-04 |

### 4.2. Tài khoản (AUTH)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-AUTH-01 | Hệ thống phải cho đăng ký bằng email (duy nhất, không phân biệt hoa thường), mật khẩu (8–72 ký tự), họ tên. Email trùng → `EMAIL_TAKEN`. | US-05 |
| FR-AUTH-02 | Khi đăng nhập đúng, hệ thống phải cấp access token (hạn 15 phút) và refresh token (hạn 7 ngày, trong cookie `httpOnly`, `Secure`, `SameSite=Strict`). | US-05 |
| FR-AUTH-03 | Nếu đăng nhập sai, thì hệ thống phải trả cùng một thông báo `INVALID_CREDENTIALS`, dù sai email hay sai mật khẩu. | US-05 |
| FR-AUTH-04 | Khi refresh token được dùng, hệ thống phải cấp cặp token mới và vô hiệu token cũ (rotation). Nếu một token đã vô hiệu bị dùng lại, thì hệ thống phải vô hiệu **mọi** refresh token cùng family với nó (sinh ra từ cùng một lần đăng nhập), trừ khi token đó vừa được thay trong 20 giây và phiên chưa đăng xuất (hai tab cùng làm mới): khi đó cấp thêm token mới. Một phiên kéo dài tối đa 30 ngày từ lúc đăng nhập. | US-05 |
| FR-AUTH-05 | Khi đăng xuất, hệ thống phải vô hiệu refresh token hiện tại và xoá cookie. | US-05 |
| FR-AUTH-06 | Hệ thống phải cho khách thêm, sửa, xoá tối đa 10 địa chỉ và đặt một địa chỉ mặc định. | US-11 |
| FR-AUTH-07 | Hệ thống phải có vai trò khách `CUSTOMER` và các vai trò nhân viên `WAREHOUSE`, `SALES`, `ADMIN` (FR-ADM-12). Đăng ký công khai luôn tạo `CUSTOMER`. | US-09, 10 |
| FR-AUTH-08 | Hệ thống phải cho người đã đăng nhập sửa họ tên của mình (1–100 ký tự); email và vai trò không sửa được. | US-05 |
| FR-AUTH-09 | Hệ thống phải cho người đã đăng nhập đổi mật khẩu khi nhập đúng mật khẩu hiện tại; mật khẩu mới theo luật của FR-AUTH-01. Đổi xong, mọi phiên khác bị thu hồi. Thử sai quá 5 lần trong 15 phút thì bị chặn. | US-05 |
| FR-AUTH-10 | Hệ thống phải cho người đã đăng nhập xem các thiết bị đang đăng nhập (trình duyệt, IP, lần dùng gần nhất), đăng xuất từng thiết bị hoặc mọi thiết bị khác. Chỉ tác động lên phiên của chính mình. | US-05 |
| FR-AUTH-11 | Hệ thống phải cho người quên mật khẩu đặt mật khẩu mới qua link gửi tới email: dùng một lần, hết hạn sau 30 phút, chỉ lưu bản băm. Email chưa đăng ký nhận cùng câu trả lời. Đặt lại xong thì mọi phiên bị thu hồi. Tối đa 5 yêu cầu trong 15 phút và 10 yêu cầu trong 24 giờ cho một email. | US-05 |
| FR-AUTH-12 | Đăng ký xong, hệ thống phải gửi link xác minh tới email: dùng một lần, hết hạn sau 24 giờ, chỉ lưu bản băm; người đang đăng nhập gửi lại được (tối đa 5 lần trong 15 phút). Tài khoản chưa xác minh vẫn mua được, chỉ được nhắc. Đặt lại mật khẩu qua email cũng tính là đã xác minh. | US-05 |
| FR-AUTH-13 | Người chưa xác minh email phải sửa được địa chỉ gõ nhầm, sau khi nhập đúng mật khẩu. Link đã gửi tới địa chỉ cũ hết tác dụng, link xác minh mới gửi tới địa chỉ mới. | US-05 |
| FR-AUTH-14 | Mật khẩu vừa được đổi hay đặt lại thì hệ thống phải gửi email báo cho chủ tài khoản. | US-05 |
| FR-AUTH-15 | Khách phải tự xoá được tài khoản sau khi nhập đúng mật khẩu: tài khoản bị ẩn danh, địa chỉ, giỏ, yêu thích, báo hàng, phiên và link email bị xoá; đơn được giữ. Từ chối khi còn đơn đang xử lý, yêu cầu trả hàng mở, khoản chờ hoàn, giao dịch bị nghi, hoặc giao dịch hết hạn chưa quá 24 giờ (`ACCOUNT_IN_USE`). Tài khoản nhân viên không tự xoá được. | US-05 |
| FR-AUTH-16 | Nhân viên tự bật được xác thực hai lớp bằng ứng dụng xác thực (TOTP, RFC 6238), nhận 8 mã dự phòng. Đã bật thì đăng nhập cần thêm mã; mỗi mã dùng một lần; tắt cần mật khẩu và mã. | US-05 |
| FR-AUTH-17 | Khi `STAFF_TWO_FACTOR_REQUIRED` bật (production), nhân viên chưa bật xác thực hai lớp chỉ dùng được trang khách và phần cài đặt của mình; mọi route `/admin` trả `TWO_FACTOR_SETUP_REQUIRED`. Trang quản trị đưa họ tới phần cài đặt. Nhân viên không tự tắt được; khách không bị ảnh hưởng. | US-05 |

### 4.3. Giỏ hàng (CART)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-CART-01 | Hệ thống phải giữ một giỏ cho mỗi khách đã đăng nhập, lưu ở server. | US-06 |
| FR-CART-02 | Khi khách đặt số lượng cho một SKU, hệ thống phải tạo hoặc cập nhật dòng đó. Số lượng ngoài khoảng 1–5 → `INVALID_QUANTITY`; giỏ đã có 20 dòng → `CART_FULL`. | US-06 |
| FR-CART-03 | Nếu số lượng yêu cầu lớn hơn tồn kho hiện tại, thì hệ thống phải từ chối với `INSUFFICIENT_STOCK` và trả số lượng tối đa còn thêm được. | US-06 |
| FR-CART-04 | Khi trả về giỏ, hệ thống phải tính lại giá theo giá bán **hiện tại**, và đánh dấu dòng nào đã hết hàng, không đủ hàng hoặc ngừng bán. | US-06 |
| FR-CART-05 | Hệ thống phải cho xoá một dòng và xoá cả giỏ. | US-06 |
| FR-CART-06 | *(P1)* Khi khách đăng nhập, hệ thống phải gộp giỏ tạm (gửi từ trình duyệt) vào giỏ server. Cùng SKU thì lấy số lớn hơn, nên gửi lại không đổi gì; không vượt BR-10. Dòng hết hàng hay ngừng bán vẫn vào giỏ để trang giỏ cảnh báo. | US-12 |
| FR-CART-07 | Khách chưa đăng nhập phải xem được giỏ tạm với giá, tồn kho và tổng tiền hiện tại do server tính; hệ thống không lưu gì. | US-12 |
| FR-CART-08 | *(P1)* Giỏ phải gợi ý sản phẩm phối cùng: còn hàng, khác danh mục, cùng môn thể thao với món trong giỏ, cùng giới tính với một món trong giỏ hoặc unisex (giỏ toàn unisex thì giới nào cũng được), mặc định 2 món. | US-12 |

### 4.4. Đặt hàng (ORD)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-ORD-01 | Khi khách đặt hàng, hệ thống phải tạo đơn từ **toàn bộ** giỏ hiện tại, với địa chỉ giao hàng, phương thức `COD`, ghi chú (≤ 500 ký tự). | US-07 |
| FR-ORD-02 | Hệ thống phải trừ tồn kho mọi dòng và tạo đơn trong **một transaction** (BR-04, BR-05). Thiếu hàng ở bất kỳ dòng nào → `OUT_OF_STOCK` kèm danh sách SKU thiếu; không trừ kho dòng nào. | US-07 |
| FR-ORD-03 | Nếu `expectedTotal` khác tổng server tính, thì hệ thống phải từ chối với `PRICE_CHANGED` kèm tổng mới (BR-06). | US-07 |
| FR-ORD-04 | Yêu cầu đặt hàng phải có header `Idempotency-Key`. Khi cùng một khách gửi lại cùng một key trong 24 giờ, hệ thống phải trả lại **đúng đơn đã tạo** và không tạo đơn mới. Cùng key nhưng khác nội dung → `IDEMPOTENCY_KEY_REUSED`. | US-07 |
| FR-ORD-05 | Khi đơn được tạo, hệ thống phải xoá các dòng đã đặt khỏi giỏ, trong cùng transaction. | US-07 |
| FR-ORD-06 | Hệ thống phải cấp cho đơn một mã dễ đọc, duy nhất, dạng `STR-YYMMDD-XXXXXX` (6 ký tự chữ và số ngẫu nhiên, không có 0/O/1/I). | US-07 |
| FR-ORD-07 | Giỏ rỗng → `CART_EMPTY`. Có dòng ngừng bán → `ITEM_UNAVAILABLE`. | US-07 |
| FR-ORD-08 | Hệ thống phải cho khách xem danh sách đơn của mình (mới nhất trước, phân trang) và chi tiết một đơn kèm lịch sử trạng thái. | US-08 |
| FR-ORD-09 | Nếu khách xem hoặc thao tác trên đơn không phải của mình, thì hệ thống phải trả `404 NOT_FOUND`, không trả `403`, để không lộ việc đơn đó tồn tại. | US-08 |
| FR-ORD-10 | Khi khách huỷ đơn hợp lệ (BR-08), hệ thống phải chuyển sang `CANCELLED` và trả hàng về kho (BR-09). | US-08 |
| FR-ORD-11 | Mỗi lần đổi trạng thái, hệ thống phải ghi một dòng lịch sử: trạng thái cũ, trạng thái mới, ai đổi, lý do, thời điểm. | US-08, 10 |
| FR-ORD-12 | Khách phải chọn được cách giao (BR-23) và xem tổng tiền của giỏ trước khi đặt (báo giá, không ghi gì). Tổng khi đặt do server tính lại theo cách giao đã chọn; lệch thì `PRICE_CHANGED`. Cách giao hiện trên đơn của khách, đơn ở quản trị và email. | US-07 |
| FR-ORD-13 | Khách phải dùng được mã giảm giá khi báo giá và đặt hàng (BR-24); mã không dùng được → `PROMO_CODE_INVALID`. Đơn chụp lại mã và số tiền giảm; khi nhiều đơn giành lượt cuối, chỉ một đơn thành công. | US-07 |
| FR-ORD-14 | Nhân viên phải nhập mã vận đơn khi giao đơn cho vận chuyển; mã hiện ở đơn của khách, đơn quản trị và email "đang giao". Đơn giao từ trước không có mã. Đơn ghi cả hãng vận chuyển; khách thấy link tra cứu của hãng ở trang đơn và trong email. | US-07 |
| FR-ORD-15 | Nếu khách đã có 5 đơn COD chờ xác nhận (BR-29), hệ thống phải từ chối đơn COD mới với `ORDER_PENDING_LIMIT`, không trừ kho. | US-07 |

### 4.5. Quản trị (ADM)

Mọi yêu cầu dưới đây chỉ dành cho nhân viên, theo quyền ở bảng dưới (FR-ADM-12). Thiếu quyền → `403 FORBIDDEN`.

| Việc | `WAREHOUSE` | `SALES` | `ADMIN` |
|---|---|---|---|
| Đơn hàng: xem, chuyển trạng thái | ✓ | | ✓ |
| Đổi trả: duyệt, từ chối, nhận hàng | ✓ | | ✓ |
| Tồn kho: sửa số | ✓ | chỉ xem | ✓ |
| Sản phẩm, phối màu, size, ảnh | | ✓ | ✓ |
| Mã giảm giá, ẩn đánh giá | | ✓ | ✓ |
| Ghi nhận hoàn tiền (đơn và đổi trả) | | | ✓ |
| Tổng quan, doanh thu, khách hàng, nhật ký thao tác, xuất CSV | | | ✓ |

| ID | Yêu cầu | Story |
|---|---|---|
| FR-ADM-01 | Hệ thống phải cho tạo, sửa, ẩn hoặc hiện Product, Colorway, ảnh (thứ tự, alt), SKU. **Không xoá cứng** những gì đã có trong đơn hàng. | US-09 |
| FR-ADM-02 | Khi tạo hoặc sửa, hệ thống phải kiểm tra: slug và mã style duy nhất, giá theo BR-02, size không trùng trong cùng Colorway. | US-09 |
| FR-ADM-03 | Khi nhân viên đặt tồn kho của SKU, yêu cầu phải kèm `version` đang thấy. Nếu `version` đã cũ (người khác đã sửa, hoặc vừa có đơn trừ kho), thì hệ thống phải từ chối với `VERSION_CONFLICT` kèm giá trị hiện tại ([ADR-0005](adr/0005-chong-ban-qua-ton-kho.md)). | US-09 |
| FR-ADM-04 | Hệ thống phải cho xem danh sách SKU sắp hết hàng (tồn ≤ ngưỡng, mặc định 3). | US-09 |
| FR-ADM-05 | Hệ thống phải cho xem danh sách đơn, lọc theo trạng thái, khoảng ngày, mã đơn, email khách. | US-10 |
| FR-ADM-06 | Khi nhân viên chuyển trạng thái, hệ thống phải kiểm tra theo bảng ở mục 3.1. Huỷ từ `CONFIRMED` hoặc `SHIPPING` phải có lý do. | US-10 |
| FR-ADM-07 | Nếu hai nhân viên cùng chuyển trạng thái một đơn, thì chỉ yêu cầu đầu tiên thành công; yêu cầu sau nhận `INVALID_TRANSITION` hoặc `VERSION_CONFLICT`. | US-10 |
| FR-ADM-08 | Hệ thống phải cho nhân viên xem doanh thu (BR-25) và số đơn đã giao trong 7, 14 hoặc 30 ngày theo từng ngày, so với kỳ liền trước; 4 sản phẩm bán chạy nhất trong kỳ; và số việc đang chờ (đơn chờ xác nhận, đơn cần hoàn tiền, size hết và sắp hết, đánh giá mới hôm nay). | US-09 |
| FR-ADM-09 | Danh sách đơn của nhân viên phải tìm được cả theo tên khách, không phân biệt dấu, và sắp xếp được theo ngày đặt hoặc tổng tiền. | US-10 |
| FR-ADM-10 | Nhân viên phải xem được mọi SKU kèm tồn kho, tìm theo tên sản phẩm, phối màu hoặc mã style (không phân biệt dấu), lọc hàng sắp hết và đã hết. | US-09 |
| FR-ADM-11 | Nhân viên phải tạo được mã giảm giá và sửa % giảm, số lượt, hạn dùng, bật hay tắt (BR-24). Không đổi được chữ của mã và không xoá mã. | US-09 |
| FR-ADM-12 | Hệ thống phải kiểm quyền theo bảng trên bằng vai trò hiện có trong database (hạ quyền có hiệu lực ngay); giao diện chỉ hiện việc người đó được làm. | US-17 |
| FR-ADM-13 | Hệ thống phải ghi ai đổi gì ở trang quản trị (sản phẩm, phối màu, size, tồn kho, mã giảm giá, hoàn tiền, đổi trả, ẩn đánh giá, vai trò, khoá tài khoản, danh mục, môn, mã vận đơn, đợt mở bán) kèm giá trị trước và sau, và ai xuất file CSV khoảng ngày nào; trong cùng transaction với thay đổi; nhật ký không sửa, không xoá được. Chuyển trạng thái đơn đã có lịch sử riêng (FR-ORD-11). | US-17 |
| FR-ADM-14 | Quản trị phải tìm được tài khoản theo tên, email, vai trò; đổi vai trò; khoá và mở khoá (khoá thì thu hồi mọi phiên, đăng nhập trả `ACCOUNT_LOCKED` chỉ sau khi đúng mật khẩu, access token đã cấp còn hạn tối đa 15 phút với API của khách). Vai trò nhân viên chỉ trao cho email đã xác minh. Không tự đổi vai trò hay khoá chính mình. | US-17 |
| FR-ADM-15 | Nhân viên phải thêm, sửa tên và thứ tự, ẩn hoặc hiện danh mục và môn; không xoá, slug sinh từ tên lúc tạo và không đổi; danh mục tối đa hai cấp. Ẩn chỉ gỡ khỏi menu và bộ lọc, sản phẩm vẫn bán. | US-17 |
| FR-ADM-16 | Quản trị phải tải được CSV đơn đặt và doanh thu theo ngày trong khoảng tối đa một năm: UTF-8 có BOM, cột ngăn bằng `;`, ghi dần ra phản hồi, ô bắt đầu bằng `= + - @` được vô hiệu để không thành công thức. | US-17 |
| FR-ADM-17 | Nhân viên phải tải được ảnh sản phẩm (webp, jpeg, png, tối đa 2 MB) lên nơi lưu ảnh bằng link ký sẵn ([ADR-0020](adr/0020-tai-anh-thang-len-r2.md)); chưa cấu hình nơi lưu thì không hiện nút, ô dán URL vẫn dùng được. | US-17 |
| FR-ADM-18 | Nhân viên phải sửa được mã vận đơn gõ nhầm khi đơn đang `SHIPPING`, kèm `version` đang thấy. Sửa được cả hãng vận chuyển. | US-10 |

### 4.6. Thanh toán online (PAY)

Cổng là **VNPay**, môi trường sandbox, API 2.1.0 ([ADR-0013](adr/0013-vnpay-sandbox.md)): khách được chuyển sang trang VNPay bằng URL có chữ ký; VNPay báo kết quả cho hệ thống qua IPN và chuyển khách về trang của Stride; hệ thống tra cứu giao dịch bằng API `querydr`.

| ID | Yêu cầu | Story |
|---|---|---|
| FR-PAY-01 | Khi khách đặt hàng với `paymentMethod = ONLINE`, hệ thống phải tạo đơn như FR-ORD-01 → 05, cùng một giao dịch `PENDING` có số tiền bằng `total`, rồi trả về `paymentUrl` của cổng. | US-13 |
| FR-PAY-02 | Nếu IPN sai chữ ký (`vnp_SecureHash`), hệ thống phải từ chối với `RspCode 97` và không đổi gì; giao dịch không tồn tại → `01`; số tiền lệch → `04` (BR-16); thiếu `vnp_ResponseCode` hoặc `vnp_TransactionStatus` → `99`, không đổi gì. | US-13 |
| FR-PAY-03 | Khi cùng một IPN (cùng `vnp_TxnRef` và kết quả) tới nhiều lần, kể cả cùng lúc, hệ thống phải xử lý đúng một lần; mọi lần đều trả HTTP 200, các lần sau với `RspCode 02`. | US-13 |
| FR-PAY-04 | Khi thông báo tới trễ hoặc sai thứ tự, hệ thống chỉ được đổi trạng thái theo mục 3.2; giao dịch thành công thì đặt `paymentStatus = PAID` trong cùng transaction (BR-15 → 17). Khách đã bị trừ tiền mà giao dịch chưa xong (mã `07`, hay trạng thái giao dịch `04`, `07`) thì không đổi trạng thái: giao dịch được đánh dấu cho nhân viên kiểm ở cổng, đơn không thanh toán lại được và không tự huỷ. | US-13 |
| FR-PAY-05 | Trong khi đơn `ONLINE` còn `PENDING`, chưa trả và chưa quá hạn, khách phải thanh toán lại được: giao dịch `PENDING` cũ chuyển `EXPIRED`, giao dịch mới được tạo. Đơn đã trả, đã huỷ, hoặc là đơn COD → `PAYMENT_NOT_ALLOWED`. Một khách được thanh toán lại tối đa 5 lần trong 15 phút, quá thì `TOO_MANY_REQUESTS`. | US-13 |
| FR-PAY-06 | Hệ thống phải đối soát: giao dịch còn `PENDING` quá 5 phút thì tự tra cứu kết quả ở VNPay (`querydr`) và áp dụng như một IPN, để IPN bị mất không làm treo đơn. Giao dịch `EXPIRED` vẫn được tra cứu trong 24 giờ từ lúc tạo, thưa dần (5, 15 rồi 60 phút một lần), để không sót tiền đã thu. Hai lần hỏi về cùng một giao dịch cách nhau ít nhất 5 phút vì VNPay từ chối hỏi dày hơn; đơn chưa trả còn dưới 5 phút là tới hạn thì nhường lần hỏi cho FR-PAY-07. | US-13 |
| FR-PAY-07 | Hệ thống phải huỷ đơn quá hạn theo BR-14 (chạy mỗi phút), ghi lịch sử với lý do "Quá hạn thanh toán". Trước khi huỷ phải hỏi cổng về mọi giao dịch còn mở của đơn: đã trả thì ghi nhận và giữ đơn, bị nghi thì giữ lại chờ nhân viên. Cổng không trả lời được thì giữ đơn thêm `PAYMENT_LOOKUP_GRACE` rồi mới huỷ. | US-13 |
| FR-PAY-08 | Mỗi ngày hệ thống phải đối soát trọn ngày hôm trước (giờ Việt Nam): đơn `ONLINE` đã trả phải có khoản thu, tổng hoàn không vượt tổng thu, trạng thái và số tiền mỗi giao dịch khớp với cổng. Lệch thì ghi lại, báo động và hiện cho người có quyền hoàn tiền; không tự sửa tiền. Cổng không trả lời thì ghi là chưa kiểm và làm bù trong 3 ngày. | US-13 |
| FR-PAY-09 | Người có quyền hoàn tiền phải lọc được đơn có giao dịch bị nghi (kể cả đơn đã huỷ) và ghi kết quả cho từng giao dịch: cổng đã thu (kèm mã giao dịch) hoặc không thu. Chỉ giao dịch đang bị nghi mới nhận, ghi một lần, có nhật ký. | US-13 |

> **Hạn chế đang có:** máy chủ production chưa kết nối được tới VNPay sandbox, nên phần hỏi cổng của FR-PAY-06 → 08 chỉ chạy được ở máy dev; trên production trạng thái chỉ đổi theo IPN hoặc do nhân viên ghi (FR-PAY-09) ([09. Lộ trình](09-roadmap.md) mục 4).

### 4.7. Thông báo qua email (NTF)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-NTF-01 | Khi đơn được tạo, đổi trạng thái, hoặc được thanh toán, hệ thống phải ghi một sự kiện vào bảng outbox **trong cùng transaction** với thay đổi đó, để tiến trình API chết giữa chừng không làm mất hay bịa ra sự kiện. | US-14 |
| FR-NTF-02 | Hệ thống phải gửi cho khách một email tiếng Việt cho mỗi sự kiện: đặt hàng thành công, đã xác nhận, đang giao, đã giao, đã huỷ (kèm lý do), thanh toán thành công, đã hoàn tiền (BR-27). | US-14 |
| FR-NTF-03 | Mỗi sự kiện chỉ được gửi tối đa một email, kể cả khi worker chạy lại. Gửi lỗi thì thử lại với thời gian chờ tăng dần; sau 11 lần (khoảng 8,5 giờ) thì chuyển vào hàng lỗi (dead-letter) và ghi log `error`. | US-14 |
| FR-NTF-04 | Đặt hàng và chuyển trạng thái không được chờ gửi email, và không được lỗi khi máy chủ email hoặc hàng đợi đang hỏng. | US-14 |
| FR-NTF-05 | Khách đã đăng nhập phải đăng ký được "báo khi có hàng" cho một size đã hết; khi size có hàng lại, mỗi đăng ký nhận đúng một email. Size đang có hàng thì từ chối (`SIZE_IN_STOCK`). Một khách có tối đa 100 đăng ký đang chờ (`STOCK_ALERTS_FULL`). | US-19 |

### 4.8. Yêu thích (FAV)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-FAV-01 | Khách đã đăng nhập phải thêm và bỏ được một sản phẩm khỏi danh sách yêu thích. Thêm lại sản phẩm đã có, hay bỏ sản phẩm không có, cho cùng kết quả (idempotent). Vượt 100 sản phẩm → `FAVORITES_FULL` (BR-22). | US-15 |
| FR-FAV-02 | Khách phải xem được danh sách yêu thích của mình, mới thêm trước, phân trang, mỗi dòng như một thẻ sản phẩm của trang danh sách (FR-CAT-02). | US-15 |
| FR-FAV-03 | Trang danh sách và trang chi tiết phải cho khách đã đăng nhập biết sản phẩm nào đã nằm trong danh sách yêu thích. | US-15 |

### 4.9. Đánh giá (REV)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-REV-01 | Khách đủ điều kiện (BR-19) phải viết, sửa và xoá được đánh giá của mình (BR-20). Khách chưa nhận hàng → `REVIEW_NOT_ALLOWED`. | US-16 |
| FR-REV-02 | Trang chi tiết phải hiện điểm trung bình (làm tròn một chữ số thập phân), số đánh giá, số đánh giá theo từng mức sao, và danh sách đánh giá đang hiện, mới nhất trước, phân trang (BR-21). | US-16 |
| FR-REV-03 | Thẻ sản phẩm ở trang danh sách phải hiện điểm trung bình và số đánh giá. Điểm được giữ sẵn trên sản phẩm và cập nhật trong cùng transaction với đánh giá, để trang danh sách không phải tính lại mỗi lần. | US-16 |
| FR-REV-04 | Mỗi đánh giá hiện tên khách đã rút gọn (ví dụ "Nguyễn A."), không bao giờ hiện email. | US-16 |
| FR-REV-05 | Nhân viên phải xem được mọi đánh giá, lọc theo sản phẩm và theo trạng thái hiện, ẩn; ẩn và hiện lại được (BR-21). | US-16 |

### 4.10. Đổi trả (RET)

| ID | Yêu cầu | Story |
|---|---|---|
| FR-RET-01 | Khách phải gửi được yêu cầu đổi trả cho đơn đã giao của mình theo BR-28 và xem trạng thái của nó; không đủ điều kiện → `RETURN_NOT_ALLOWED`. | US-18 |
| FR-RET-02 | Nhân viên phải duyệt, từ chối, nhận hàng (cộng trả kho đúng một lần, trừ khi hàng không còn bán được) và ghi nhận hoàn tiền theo mục 3.3; khách được báo qua email ở mỗi bước. | US-18 |
| FR-RET-03 | Hệ thống phải xoá ngân hàng, số tài khoản và tên chủ tài khoản 30 ngày sau khi yêu cầu trả hàng đóng (`REFUNDED` hoặc `REJECTED`). | US-18 |

### 4.11. Mở bán giới hạn (DROP)

| ID | Yêu cầu | US |
|---|---|---|
| FR-DROP-01 | Nhân viên phải đặt được đợt mở bán cho một phối màu (giờ mở, giờ đóng); giờ mở ở tương lai, hai đợt của một phối màu không chồng giờ. Số đôi bán là tồn kho các size. Đợt đã mở chỉ đổi được giờ đóng và không xoá được. | US-19 |
| FR-DROP-02 | Từ lúc tạo đợt tới giờ đóng, phối màu không mua được qua giỏ (`DROP_ONLY`) và hệ thống không gửi báo có hàng cho các size của nó. Sau giờ đóng thì bán bình thường. | US-19 |
| FR-DROP-03 | Trong giờ mở, khách mua ngay một đôi: đơn `ONLINE`, không mã giảm giá, trừ kho lúc tạo đơn; chưa trả sau 15 phút thì huỷ và trả kho (BR-14). Mỗi tài khoản một đơn mỗi đợt, kể cả đơn đã huỷ (`DROP_LIMIT`). Không bán quá tồn kho. | US-19 |
| FR-DROP-04 | Khách xem được các đợt sắp mở và đang mở, đếm ngược theo giờ server, size còn hay hết nhưng không thấy số tồn. | US-19 |

## 5. Yêu cầu phi chức năng

| ID | Yêu cầu | Cách đo | Mốc |
|---|---|---|---|
| NFR-01 | `GET /products` với tối đa 3 bộ lọc: p95 ≤ 300 ms, p99 ≤ 800 ms với dữ liệu 2.000 Colorway / 25.000 SKU, 20 người dùng đồng thời | k6 (sơ bộ trên máy dev ở M1; seed lớn trên VPS ở M7) | M1, M7 |
| NFR-02 | 50 yêu cầu đặt hàng đồng thời cho một SKU còn 1 cái: đúng 1 đơn thành công, 49 nhận `OUT_OF_STOCK`, tồn kho cuối = 0. Lặp 20 lần, không có lần nào sai | Integration test (`order-concurrency.int.test.ts`) | M3 |
| NFR-03 | Gửi 10 lần cùng một `Idempotency-Key` (tuần tự và đồng thời): đúng 1 đơn | Integration test | M3 |
| NFR-04 | Mật khẩu băm bằng argon2id; không log mật khẩu, token, header `Authorization` | Review code; test log | M2 |
| NFR-05 | Đăng nhập sai quá 5 lần trong 15 phút từ cùng email và IP thì bị chặn tạm thời (`429 TOO_MANY_REQUESTS`); một email bị thử quá 100 lần trong một giờ từ mọi IP, hay một IP đăng nhập quá 100 lần trong 15 phút (kể cả đúng), cũng bị chặn; đặt lại mật khẩu xong thì gỡ chặn theo email và theo cặp email + IP của người đặt lại | Integration test | M2 |
| NFR-06 | Giao diện dùng được từ 360 px; các luồng chính dùng được bằng bàn phím, độ tương phản đạt WCAG 2.1 AA | Lighthouse Accessibility ≥ 90; thử thủ công | M4 |
| NFR-07 | Trang chủ, trang danh sách và trang chi tiết: LCP ≤ 2,5 s, CLS ≤ 0,1 ở chế độ giả lập 4G | Lighthouse (job `perf` trên CI từ M4.5) | M4, M4.5, M7 |
| NFR-08 | Coverage của `services/`, `repositories/` và `models/` ≥ 80% (dòng và nhánh) | Vitest coverage trên CI | M1 trở đi |
| NFR-09 | Mọi request có `requestId` xuyên suốt log; log dạng JSON | Kiểm tra log | M1 |
| NFR-10 | Cấu hình hoàn toàn qua biến môi trường; không có secret trong repo | Review; secret scanning trên CI | M0, M5 |
| NFR-11 | Trong khi người dùng bật `prefers-reduced-motion`, trang không được có chuyển động trang trí (phóng ảnh khi rê chuột, cuộn mượt). Trang không được có nội dung tự chạy hoặc tự chuyển (banner xoay vòng, băng chuyền tự cuộn) | E2E test (`home.spec.ts`) | M4.5 |
| NFR-12 | Cùng một IPN gửi 10 lần song song, và các IPN gửi theo thứ tự đảo: trạng thái cuối của giao dịch và của đơn đúng như mục 3.2, đúng một email "thanh toán thành công". Lặp 20 lần, không có lần nào sai | Integration test (`payment-webhook-concurrency.int.test.ts`) | M5 |
| NFR-13 | API và worker xuất metrics dạng Prometheus: thời gian phản hồi theo route (histogram), số đơn tạo mới, số lỗi `OUT_OF_STOCK`, độ sâu hàng đợi, độ trễ của outbox. Cổng metrics không đi qua cổng công khai của API | Integration test | M5 |
| NFR-14 | Nếu có cache: dữ liệu khách thấy cũ tối đa 32 giây; nhân viên sửa sản phẩm, giá, tồn kho thì khách thấy bản mới sau tối đa 2 giây. Cache hỏng (ví dụ Redis tắt) thì API vẫn trả đúng dữ liệu từ database, không lỗi 5xx | Integration test | M7 |
| NFR-15 | Chạy nhiều bản API sau bộ chia tải: giới hạn request chung theo IP vẫn đúng với cả hệ thống, không thành `max` × số bản | Integration test | M7 |

## 6. Ma trận truy vết

Bảng đầy đủ (yêu cầu → test) được duy trì ở [07. Test plan, mục 6](07-test-plan.md#6-ma-trận-truy-vết). Mỗi test case ghi ID yêu cầu trong tên, ví dụ `it('FR-ORD-02: rolls back all lines when one is out of stock')`.

## 7. Lịch sử thay đổi

Xem lịch sử git của file này.
