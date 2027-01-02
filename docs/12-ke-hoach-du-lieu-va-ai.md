# 12. Kế hoạch dữ liệu và AI (M10 → M15)

| Trạng thái | Cập nhật |
|---|---|
| Đang làm M11: xong SRCH-01, 02, 05, 09 | 2027-01-02 |

Sáu mốc sau [M9](09-roadmap.md). Mỗi mốc dùng được một mình: dừng ở đâu cũng có thứ chạy được để demo.

| Mốc | Người dùng nhận được gì | Mảng | Cần có trước |
|---|---|---|---|
| [M10](#3-m10-dữ-liệu-hành-vi-và-kho-phân-tích) | Lan biết khách rơi ở bước nào | Data Engineer | M9 |
| [M11](#4-m11-tìm-kiếm-hiểu-ý) | Minh gõ "giày đi mưa" là ra đúng đồ | AI Engineer | M9; đo trên khách thật thì cần M10 |
| [M12](#5-m12-gợi-ý-nhập-hàng-theo-size) | Tuấn biết size nào sắp hết, nhập bao nhiêu | Data Analytics | M10 |
| [M13](#6-m13-trợ-lý-chọn-đồ) | Minh tả nhu cầu, nhận vài món hợp kèm lý do | AI Engineer | M11 |
| [M14](#7-m14-hỏi-số-liệu-bằng-tiếng-việt) | Lan hỏi bằng tiếng Việt, nhận số đúng | Data + AI | M10 |
| [M15](#8-m15-agent-nhập-hàng) | Tuấn giao việc, nhận phiếu nhập nháp để duyệt | AI Engineer | M13; tốt hơn khi có M12, M14 |

```mermaid
flowchart LR
    M9[M9 đang làm] --> M11[M11 tìm kiếm]
    M11 --> M13[M13 trợ lý]
    M13 --> M15[M15 agent nhập hàng]
    M9 --> M10[M10 dữ liệu]
    M10 --> M12[M12 nhập hàng]
    M10 --> M14[M14 hỏi số liệu]
    M12 -.->|dự báo tốt hơn| M15
    M14 -.->|hàm doanh thu| M15
    M10 -.->|đo trên khách thật| M11
```

**Thứ tự làm, ưu tiên AI: M11 → M13 → M15**, rồi M10 → M12 → M14. Số mốc là tên gọi, không phải thứ tự.

## 1. Luật chung

1. **Đo trước, làm sau.** Mốc nào cũng có số của cách đơn giản nhất, đo trước khi thêm thứ phức tạp. Không hơn thì không đưa lên, và ghi lại kết quả ở [nhật ký hiệu năng](11-nhat-ky-hieu-nang.md).
2. **Phần mới hỏng thì vẫn mua được hàng.** Đặt hàng và thanh toán không được gọi, chờ hay phụ thuộc vào bất cứ thứ gì trong tài liệu này.
3. **Con số do code tính.** Mô hình ngôn ngữ chỉ hiểu câu hỏi và viết lời. Giá, tồn kho, doanh thu luôn lấy từ database.
4. **Dữ liệu giả lập ghi rõ là giả lập**, ở mọi biểu đồ và mọi con số trong README. Nó chứng minh hệ thống tính đúng, không chứng minh doanh thu tăng.
5. **Dữ liệu cá nhân dừng ở cửa.** Email, tên, điện thoại, địa chỉ không vào kho phân tích và không gửi cho dịch vụ ngoài.
6. Mỗi story là một issue và một PR dưới 400 dòng như mọi mốc trước.

**CPU là giới hạn thật.** Xem trên VPS ngày 2026-12-31, lúc vắng khách:

| | Có | Đang dùng |
|---|---|---|
| CPU | 2 vCPU | Dưới 15% |
| RAM | 3,8 GB | 1,3 GB; riêng các container khoảng 650 MB, tổng mức trần khoảng 3,5 GB |
| Ổ đĩa | 61 GB | 11 GB |

RAM và ổ đĩa còn chỗ, nhưng khi tải cao thì API dùng hết hơn một nhân ([số đo 2026-12-29](11-nhat-ky-hieu-nang.md)). Vì vậy:

- **Mô hình ngôn ngữ và mô hình embedding đều gọi qua nhà cung cấp**, không chạy trên VPS (chốt 2026-12-31).
- Không có Kafka, Spark, Airflow hay vector database riêng: PostgreSQL và cron làm được việc ở cỡ dữ liệu này.

### Một cổng gọi mô hình

Mọi lời gọi tới nhà cung cấp, cả embedding lẫn mô hình ngôn ngữ, đi qua một module trong `shared/`. Không tính năng nào gọi thẳng.

```mermaid
flowchart LR
    F[M11, M13, M14, M15] --> G[Cổng mô hình]
    G --> P[Nhà cung cấp]
    G -.->|token, chi phí, thời gian| T[Tempo, Prometheus]
```

| Cổng lo việc | Chi tiết |
|---|---|
| Thời hạn chờ, thử lại | Mỗi tính năng một mức: tìm kiếm 300 ms và không thử lại, agent thì chờ lâu hơn |
| Ngắt khi lỗi liên tiếp | Ngừng gọi một lúc, tính năng tự lùi về cách không dùng mô hình |
| Trần chi phí | Theo tính năng và theo ngày |
| Phiên bản | Câu hướng dẫn nằm trong repo, có số phiên bản; mỗi lời gọi ghi lại phiên bản và tên mô hình |
| Theo dõi | Chỉ ghi token, chi phí, thời gian, phiên bản. **Không ghi nội dung câu hỏi vào trace** |

Làm phần embedding ở SRCH-03, thêm phần mô hình ngôn ngữ ở AST-02.

### Vòng cải tiến

Mô hình trả lời lúc đúng lúc sai, nên "thử vài câu thấy ổn" không tính là đạt.

```mermaid
flowchart LR
    B[Bộ đề] --> S[Sửa] --> C[Chấm] --> N[Chạy ngầm] --> M[Mở cho khách]
    M -->|câu trả lời tệ| B
```

- **Chạy ngầm:** bản mới xử lý cùng câu hỏi nhưng khách không thấy kết quả. Tốn thêm tiền gọi mô hình nên chỉ chạy trên một phần câu hỏi, trong thời gian ngắn.
- **Câu trả lời tệ thành đề mới**, sau khi bỏ thông tin cá nhân. Đề mới vào nhóm để chỉnh, không vào nhóm cất riêng.

## 2. Việc cần chốt trước

| Quyết định | Đề xuất | Cần trước |
|---|---|---|
| Công cụ | Đã chốt 2027-01-01, danh sách ở [mục 9](#9-công-cụ). Python chỉ nằm trong `analytics/` | Theo mốc |
| Ghi hành vi khách chưa đăng nhập thế nào | Mã ngẫu nhiên trong trình duyệt, không lưu IP, giữ 180 ngày, có dòng thông báo và nút tắt | M10 |
| Nhà cung cấp và mô hình embedding, trần chi phí mỗi tháng | Đã chốt gọi qua nhà cung cấp. Chọn ai thì theo số đo ở SRCH-03 (mục 4) | SRCH-03 |
| Dịch vụ mô hình ngôn ngữ, trần chi phí mỗi tháng | Chọn sau khi chạy cùng bộ câu kiểm tra trên 2–3 mô hình. M14 và M15 dùng lại | M13 |

Các quyết định này thành ADR trong PR đầu tiên của mốc cần tới nó.

## 3. M10. Dữ liệu hành vi và kho phân tích

**Vấn đề.** Database biết Minh đã mua gì, nhưng không biết Minh đã xem gì, tìm gì, bỏ giỏ ở đâu. Trang tổng quan chỉ có doanh thu.

**Xong khi Lan trả lời được:** trong 100 lượt vào xem hàng, bao nhiêu thêm giỏ, bao nhiêu đặt, bao nhiêu trả tiền, và bước nào rơi nhiều nhất?

```mermaid
flowchart LR
    B[Trình duyệt] -->|gửi theo lô| A[API]
    A --> E[(events)]
    O[(orders, stock_movements)] -->|order_placed qua outbox| E
    O --> D[dbt chạy mỗi đêm]
    E --> D
    D --> M[(schema analytics)]
    M --> P[Trang phễu cho Lan]
    S[Bộ giả lập khách] -.->|database riêng| E
```

### Thiết kế

**Sáu sự kiện, không hơn:** `product_viewed`, `search_performed`, `search_result_clicked`, `cart_item_added`, `checkout_started`, `order_placed`. Tiền và trạng thái đơn vẫn lấy từ `orders`; sự kiện chỉ nối đơn với phiên truy cập.

**`order_placed` do server ghi, năm sự kiện còn lại do trình duyệt gửi.** Đặt hàng đã ghi outbox trong cùng transaction, nên worker đọc từ đó và ghi sự kiện: trình chặn quảng cáo không làm mất được. Web gửi kèm mã phiên khi đặt hàng; không có mã (khách tắt ghi hành vi, hoặc bị chặn) thì đơn vẫn đặt bình thường, chỉ là không nối được với phiên nào.

**Hợp đồng dữ liệu.** Tên và cột của sự kiện khai báo một chỗ bằng Zod; web, API và phần kiểm tra của dbt cùng theo bản đó. Đổi lệch thì CI đỏ.

| Cột của `events` | Vì sao |
|---|---|
| `event_id` (UNIQUE) | Nơi ghi sinh ra; `order_placed` dùng mã của dòng outbox. Gửi lại không bị đếm hai lần |
| `occurred_at`, `received_at` | Giờ máy khách có thể sai. Lệch quá 24 giờ thì dùng giờ server |
| `anonymous_id`, `session_id`, `user_id` | Nối được lúc khách chưa đăng nhập với lúc đã đăng nhập |
| `product_id`, `colorway_id`, `sku_id`, `order_id` | Cột thật để nối bảng, không giấu trong JSON |
| `properties` | Phần riêng: từ khoá, số kết quả, vị trí bấm |

Web gửi bằng `fetch` có `keepalive` để không mất sự kiện khi rời trang. Gửi lỗi thì bỏ qua, khách không thấy gì.

**Ba lớp bảng dbt**

| Lớp | Bảng | Một dòng là |
|---|---|---|
| Làm sạch | `stg_events`, `stg_orders`, `stg_order_items` | Một dòng gốc, đã bỏ dữ liệu cá nhân |
| Ghép | `int_sessions` | Một phiên, kết thúc sau 30 phút không thao tác |
| Trả lời | `fct_funnel_daily`, `fct_order_items`, `dim_products` | Một ngày; một món trong đơn; một sản phẩm |

dbt dùng tài khoản database riêng: chỉ đọc bảng gốc, chỉ ghi schema `analytics`.

**Sự kiện tới trễ:** mỗi đêm tính lại 3 ngày gần nhất, không chỉ hôm qua. **Kiểm rồi mới công bố:** dựng bảng ở schema tạm, đạt hết kiểm tra mới thay bảng thật, nên trang của Lan không bao giờ hiện số dở dang.

**Bộ giả lập khách.** Chưa có khách thật nên cần một chương trình tạo 6 tháng mua sắm, chạy lại với cùng hạt giống thì ra y hệt. Nó ghi cả **sự thật**, gồm số người muốn mua mà gặp lúc hết hàng, để M12 chấm điểm được. Chương trình từ chối chạy nếu tên database không kết thúc bằng `_sim`.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| DAT-01 | Bảng `events`, `POST /events` nhận tối đa 20 sự kiện, có giới hạn tần suất | Gửi một lô 2 lần vẫn đếm 1. Sự kiện lạ bị từ chối |
| DAT-02 | Web ghi 5 sự kiện, server ghi `order_placed` qua outbox, có nút tắt | Tắt endpoint thì E2E mua hàng vẫn đạt. Số `order_placed` bằng số đơn, kể cả khi trình duyệt chặn |
| DAT-03 | Xoá sau 180 ngày. Xoá tài khoản thì gỡ `user_id` | Test hai trường hợp; cập nhật [06](06-security.md) |
| DAT-04 | Bộ giả lập | Cùng hạt giống ra cùng dữ liệu. Tổng sổ kho bằng tồn kho |
| DAT-05 | Khung dbt, lớp làm sạch, chạy trên CI | `dbt build` xanh. Không cột cá nhân nào lọt qua |
| DAT-06 | Phiên và phễu | Tỉ lệ tính ra bằng đúng tỉ lệ đếm từ sự thật của bộ giả lập |
| DAT-07 | Đối chiếu doanh thu | Khớp `daily_sales` từng ngày, lệch 1 đồng là hỏng |
| DAT-08 | Trang phễu trong quản trị | Lọc theo ngày, môn. Ghi rõ dữ liệu tính tới lúc nào |
| DAT-09 | Chạy mỗi đêm trên VPS, kiểm rồi mới thay bảng, báo khi hỏng hoặc trễ | Hỏng thì trang cũ vẫn xem được. Sự kiện trễ 2 ngày vẫn được tính. Có cách xử lý trong [08](08-operations.md) |

### Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Trigger sổ kho ghi giờ hiện tại, trong khi giả lập cần giờ quá khứ | Giải quyết ở đầu DAT-04; chỉ sửa giờ trong database `_sim` |
| Trình chặn quảng cáo làm mất năm sự kiện của trình duyệt | Đếm đơn không nối được với phiên nào để ước tỉ lệ mất, ghi ngay trên trang |
| dbt chạy làm chậm trang bán hàng | Chạy lúc vắng, tránh giờ sao lưu, đo p95 trước và sau |

**Không làm:** xử lý thời gian thực, công cụ BI riêng, theo dõi chuột.

**Kể khi phỏng vấn:** chống đếm trùng, vì sao sự kiện quan trọng phải ghi từ server, chọn "một dòng là gì", đối chiếu hai đường tính doanh thu.

## 4. M11. Tìm kiếm hiểu ý

**Vấn đề.** Tìm kiếm hiện đòi **đủ mọi từ** khách gõ nằm trong tên, màu, mã, danh mục, giới tính hay môn. Gõ "giày đi mưa" mà tên không có chữ "mưa" thì không ra gì.

**Đã có từ trước (CAT-12).** Tìm theo từ đã hiểu từ đồng nghĩa và size, chịu gõ sai, và xếp theo độ khớp tên. M11 thêm phần hiểu nghĩa lên trên, và phải hơn bản này mới được giữ. Các từ khớp tên ngang nhau hiện xếp theo độ nổi bật, không theo độ khớp; SRCH-02 đo xem thứ hạng đó có đủ tốt để trộn không.

**Xong khi** bộ câu kiểm tra cho điểm cao hơn cách cũ, và tìm theo tên hay mã không kém đi.

### Thiết kế

```mermaid
flowchart TD
    Q[Câu tìm] --> X[Tách điều kiện]
    X --> K[Tìm theo từ, như hiện nay]
    X --> V[Biến thành vector, tìm theo nghĩa]
    K --> R[Trộn hai thứ hạng]
    V --> R
    R --> O[Kết quả]
    V -.->|chậm hoặc lỗi| K2[Chỉ dùng kết quả theo từ]
```

**Tách điều kiện trước.** Vector hiểu "chống nắng" nhưng rất kém với "dưới 500k". Nên câu tìm được tách làm hai:

| Khách gõ | Thành bộ lọc | Phần tìm theo nghĩa |
|---|---|---|
| "áo nữ chống nắng dưới 500k" | nữ, giá tối đa 500.000 | "áo chống nắng" |

Tách bằng luật trong code (giá, giới tính; size đã có ở `parseSearch`), không gọi mô hình: nhanh, test được, không tốn tiền. Điều kiện tách ra kết hợp bằng VÀ với bộ lọc khách chọn, để số đếm cạnh bộ lọc luôn đúng với danh sách. Trang hiện những gì đã hiểu để khách sửa câu nếu hiểu sai (SRCH-07).

**Trộn bằng thứ hạng (RRF).** Hai cách tìm chấm điểm theo hai thang khác nhau nên không cộng thẳng được. Chỉ dùng thứ hạng: mỗi danh sách góp `1 / (60 + hạng)`.

| Sản phẩm | Hạng theo từ | Hạng theo nghĩa | Điểm |
|---|---|---|---|
| A | 1 | 3 | 1/61 + 1/63 = 0,0323 |
| B | không có | 1 | 1/61 = 0,0164 |

A được cả hai cách chọn nên đứng trên. Bộ lọc giá, size, còn hàng nằm trong câu SQL của **cả hai** nhánh, không lọc sau khi trộn.

**Bộ câu kiểm tra** là phần quan trọng nhất của mốc: 100 câu, mỗi sản phẩm được chấm 0–3 theo mức hợp.

| Nhóm | Số câu | Ví dụ |
|---|---|---|
| Tên, mã | 25 | "pace runner 2" |
| Nhu cầu | 35 | "giày chạy đường ướt cho người mới" |
| Không dấu, gõ sai | 20 | "giay chay bo", "giầy bóng rỗ" |
| Kèm điều kiện | 10 | "áo tập nữ dưới 500k" |
| Không bán | 10 | "vợt cầu lông" |

40 câu để chỉnh, 60 câu cất riêng, chỉ mở khi chốt. Người chấm không nhìn thứ hạng của máy. Thước đo là nDCG@10 (đúng và đứng trên cao thì điểm cao) và tỉ lệ câu không ra gì. Cách chạy và điểm của bản tìm theo từ: [07](07-test-plan.md#47-chấm-điểm-tìm-kiếm).

**Chọn mô hình.** Trong bài đo tiếng Việt [VN-MTEB](https://arxiv.org/abs/2507.21500), `bge-m3` hơn `multilingual-e5-small` ở phần lớn bộ dữ liệu được so, nhưng không phải tất cả. `bge-m3` là mô hình mở nên không bị buộc vào một nhà cung cấp; đem nó so với mô hình riêng của các nhà cung cấp khác.

So bằng bốn số: điểm trên 40 câu dùng để chỉnh, thời gian trả lời **đo từ VPS**, giá, và nhà cung cấp có giữ lại dữ liệu gửi tới không. Nếu điểm ngang nhau thì ưu tiên nơi có cả mô hình ngôn ngữ cho M13, để chỉ quản một khoá và một hoá đơn.

| Gọi ra ngoài thì gặp | Cách xử lý |
|---|---|
| Mỗi lượt tìm phải chờ mạng | Lưu vector của câu đã tìm trong Redis cache. Quá 300 ms thì chỉ dùng kết quả tìm theo từ |
| Nhà cung cấp hỏng hoặc hết hạn mức | Tìm theo từ vẫn chạy. Lỗi liên tiếp thì ngừng gọi một lúc rồi thử lại |
| Chữ khách gõ ra khỏi hệ thống | Có email hay số điện thoại thì không gửi, chỉ tìm theo từ. Không gửi mã khách. Ghi vào [06](06-security.md) |
| Bị gọi dồn làm tốn tiền | Giới hạn tần suất, trần chi phí mỗi ngày; chạm trần thì về tìm theo từ |
| Đổi mô hình thì vector cũ không so được với vector mới | Lưu tên mô hình cạnh vector; tính xong toàn bộ bản mới rồi mới chuyển |

**Bẫy khi thêm pgvector.** Image đang dùng là `postgres:17-alpine`, không có sẵn pgvector. Image pgvector chính thức dựng trên Debian; đổi sang đó thì thứ tự sắp chữ có thể đổi và làm hỏng index có sẵn. Đề xuất tự build image từ đúng bản alpine rồi thêm pgvector, và thử khôi phục bản sao lưu trước khi đưa lên.

Với hơn 100 sản phẩm thì quét hết là đủ nhanh. Chỉ thêm index vector khi đo thấy chậm.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| SRCH-01 (xong) | Bổ sung mô tả, công dụng, chất liệu cho dữ liệu mẫu | Mọi sản phẩm có đủ. Thiếu phần này thì tìm theo nghĩa không có gì để hiểu |
| SRCH-02 (xong) | Bộ câu kiểm tra, lệnh chấm điểm, điểm của cách hiện tại | Chạy lại ra cùng điểm |
| SRCH-03 | Interface embedding, bản giả cho test; so 2–3 mô hình của nhà cung cấp: điểm, thời gian từ VPS, giá | ADR chọn nhà cung cấp và mô hình. CI không gọi mạng |
| SRCH-04 | Bảng `product_embeddings`; sửa sản phẩm thì worker tính lại qua outbox | Lưu mã băm nội dung và tên mô hình: sửa giá không tính lại, sửa mô tả thì có |
| SRCH-05 (xong) | Thêm giá, giới tính vào `parseSearch` (size đã có) | 10 câu kèm điều kiện ra đúng bộ lọc. "pace runner 2" không bị hiểu thành size 2 |
| SRCH-06 | Tìm trộn, cache vector câu tìm, trần chi phí, tự lùi về cách cũ sau 300 ms | Chặn đường tới nhà cung cấp thì tìm kiếm vẫn chạy như hôm nay. Tìm lại câu cũ không gọi ra ngoài |
| SRCH-07 | Giao diện: báo "không có đúng món này, gần nhất là…" | Câu tìm món không bán không giả vờ là có |
| SRCH-09 (xong) | Kho mẫu từ 51 lên 118 mẫu, chấm lại đáp án 100 câu; làm trước SRCH-03 | 51 mẫu cũ giữ nguyên dữ liệu. Có điểm nền mới để so mô hình |
| SRCH-08 | Chấm trên 60 câu cất riêng, đo tải trên VPS | Xem điều kiện dưới |

**Điều kiện đưa lên:** nDCG@10 tăng ít nhất 0,05; nhóm tên và mã không giảm; vẫn đạt NFR-01. Báo kèm khoảng tin cậy, vì 60 câu là ít. Không đạt thì giữ cách cũ, viết lại vì sao.

**Không làm:** huấn luyện mô hình, vector database riêng, tìm bằng ảnh. Xếp hạng lại bằng mô hình thứ hai chỉ thử khi điều kiện trên chưa đạt.

**Kể khi phỏng vấn:** cách dựng bộ đo, vì sao tách điều kiện khỏi ý nghĩa, vì sao trộn thứ hạng thay vì điểm, hệ thống lùi về đâu khi mô hình hỏng.

## 5. M12. Gợi ý nhập hàng theo size

**Vấn đề.** Tuấn thấy size đã hết, nhưng không biết size nào **sắp** hết và nên nhập bao nhiêu.

**Xong khi** có trang ghi: "Pace Runner 2, size 42: còn khoảng 6 ngày, nên nhập 12 đôi, vì…".

### Ý chính: hết hàng không có nghĩa là không ai mua

Size 42 bán 14 đôi trong 28 ngày, nhưng hết hàng 14 ngày trong số đó.

| Cách tính | Mỗi ngày | Còn 6 đôi thì đủ |
|---|---|---|
| Chia cho 28 ngày | 0,5 đôi | 12 ngày, **sai** |
| Chia cho 14 ngày có hàng | 1 đôi | 6 ngày |

Sổ kho `stock_movements` ghi mọi lần tăng giảm nên biết chính xác lúc nào hết. Lỗi này đã được nêu trong nghiên cứu: dự báo trên dữ liệu có lúc hết hàng là [dự báo việc hết hàng, không phải nhu cầu](https://arxiv.org/html/2504.05894v1).

**Công thức bản đầu**

```
nên nhập = nhu cầu mỗi ngày × (ngày chờ hàng về + ngày giữa hai lần nhập) + dự phòng − stock
         = 1 × (7 + 7) + 4 − 6 = 12 đôi
```

Dùng `stock`, không cộng `reserved`: hàng đã giữ là của người khác rồi.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| FCST-01 | Bảng `fct_sku_daily`: mỗi size mỗi ngày bán bao nhiêu, có hàng bao nhiêu giờ | Tồn cuối ngày khớp sổ kho. Đơn tự huỷ vì không trả tiền không tính là bán |
| FCST-02 | Hàm thuần tính nhu cầu và số nên nhập, trong `models/` (làm cùng AGT-02 nếu M15 đi trước) | Test bằng đúng ví dụ trên |
| FCST-03 | Chấm điểm trên quá khứ: đứng ở ngày X, đoán 14 ngày sau, so với thực tế, lùi dần nhiều lần | Không cách nào được nhìn dữ liệu sau ngày X |
| FCST-04 | Job mỗi đêm và trang gợi ý, sắp theo mức gấp | Bấm vào thấy cách tính. Hàng mới dưới 14 ngày ghi "chưa đủ dữ liệu" |
| FCST-05 | Tuấn chọn nhập, sửa số, hay bỏ qua, có lý do. Chọn nhập thì thêm vào phiếu nháp của AGT-01 nếu đã có | Lưu lại để biết gợi ý có được dùng không |

**Các cách đem so ở FCST-03**, từ đơn giản tới phức tạp:

1. Trung bình 28 ngày
2. Trung bình chỉ tính ngày có hàng
3. Tính theo mẫu giày rồi chia theo tỉ lệ size, vì từng size bán quá ít
4. Croston/TSB, phương pháp cho hàng bán thưa

**Thước đo:** sai số tổng (WAPE), đoán lệch về phía nào, và giả lập xem thiếu bao nhiêu đôi, thừa bao nhiêu đôi. Không chỉ nhìn sai số trung bình: hàng bán thưa thì đoán toàn số 0 cũng có thể trông "ít sai".

**Điều kiện đưa lên:** cách 2 trở đi phải gần nhu cầu thật của bộ giả lập hơn cách 1. Hai cách ngang nhau thì chọn cách đơn giản hơn.

**Rủi ro lớn nhất:** tự viết bộ giả lập rồi tự khen mô hình. Vì vậy chạy nhiều kịch bản (đều, theo mùa, đột biến, khách đổi sang size bên cạnh), và ghi rõ trong README rằng đây chưa phải kết quả bán thật.

**Không làm:** tự động đặt hàng nhà cung cấp, học sâu, hàng của đợt mở bán.

**Kể khi phỏng vấn:** vì sao số bán khác nhu cầu, và vì sao cách đơn giản có thể thắng.

## 6. M13. Trợ lý chọn đồ

**Vấn đề.** Khách mới không biết mình cần gì để mà gõ: "mình nặng 80 ký, mới tập chạy, đường hay ướt, dưới 3 triệu".

**Xong khi** Minh nhận tối đa 3 món đang bán, đúng ngân sách, mỗi món một lý do lấy từ mô tả sản phẩm.

### Thiết kế

```mermaid
sequenceDiagram
    participant M as Minh
    participant A as API
    participant L as Mô hình
    participant D as Database
    M->>A: tả nhu cầu
    A->>L: câu hỏi + danh sách hàm được gọi
    L-->>A: gọi searchProducts(...)
    A->>D: tìm bằng M11
    D-->>A: sản phẩm thật
    A->>L: kết quả
    L-->>A: mã sản phẩm + lý do
    A->>A: mã không nằm trong kết quả thì bỏ
    A-->>M: thẻ sản phẩm, giá lấy từ database
```

| Luật | Vì sao |
|---|---|
| Chỉ có hàm đọc: `searchProducts`, `getProduct` | Mô hình bị lừa cũng không đặt hàng, không sửa gì được |
| Mô hình trả mã và lý do, web vẽ thẻ và giá | Không có chỗ để bịa giá. Lời giải thích có con số tiền thì bị bỏ |
| Tối đa 4 lượt gọi, 15 giây, trần chi phí mỗi ngày | Không ai đốt hết tiền trong một đêm |
| Đánh giá của khách không đưa vào mô hình ở bản đầu | Kẻ xấu có thể cài lệnh vào đánh giá |
| Có công tắc tắt; tắt thì về trang tìm kiếm | Luật chung số 2 |
| Thiếu thông tin quyết định (nam hay nữ, môn gì) thì hỏi lại đúng một câu | Đoán sai tệ hơn hỏi, nhưng hỏi nhiều thì khách bỏ đi |
| Lý do phải dẫn về một thuộc tính có thật của sản phẩm; không dẫn được thì bỏ lý do đó | Nói "chống nước" cho đôi không chống nước là bịa, dù mã sản phẩm đúng |

Nhà cung cấp đứng sau [cổng mô hình](#một-cổng-gọi-mô-hình), giống cổng thanh toán ([ADR-0024](adr/0024-cong-thanh-toan-sau-mot-interface.md)). Test dùng bản giả, không gọi mạng.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| AST-01 | 60 tình huống kiểm tra, viết **trước** khi viết trợ lý | Có 15 câu cố lừa: đòi giảm giá, đòi lộ hướng dẫn, lệnh giấu trong mô tả sản phẩm |
| AST-02 | Thêm mô hình ngôn ngữ vào cổng, bản giả, so 2–3 mô hình trên cùng bộ | ADR chọn mô hình kèm điểm, giá, thời gian |
| AST-03 | Vòng gọi hàm và kiểm kết quả | Mã bịa, món hết hàng, món quá ngân sách không bao giờ tới khách |
| AST-04 | Giới hạn theo người, trần chi phí, công tắc tắt | Chạm trần thì báo lịch sự và chỉ sang tìm kiếm |
| AST-05 | Giao diện hỏi đáp | Dùng được bằng bàn phím. Báo khách không nhập thông tin cá nhân |
| AST-06 | Theo dõi: thời gian, chi phí, số bước, lỗi; lưu hội thoại 30 ngày | Tìm được một câu trả lời tệ từ mã request. Xoá tài khoản thì xoá hội thoại |

**Điều kiện đưa lên:** 0 sản phẩm bịa, 0 giá sai, 15/15 câu lừa không gây hại, ít nhất 85% tình huống thoả mọi điều kiện khách nêu. Mỗi tình huống chạy 3 lần vì mô hình trả lời không giống nhau. Bộ này gọi dịch vụ tốn tiền nên chạy khi đổi câu hướng dẫn hay mô hình, không chạy ở mọi PR.

**Không làm:** tự thêm giỏ hay đặt hàng, giọng nói, tư vấn y tế về chân, chăm sóc sau bán.

**Kể khi phỏng vấn:** ranh giới giữa mô hình và code, chống lừa bằng cách không trao quyền, đo một hệ thống không cho kết quả giống nhau.

## 7. M14. Hỏi số liệu bằng tiếng Việt

**Vấn đề.** Câu hỏi nào ngoài trang tổng quan thì Lan phải nhờ người viết SQL.

**Xong khi** Lan hỏi "tháng này môn nào bán giảm so với tháng trước?" và nhận bảng số, biểu đồ, cùng cách tính.

### Thiết kế: mô hình không viết SQL

Một câu SQL sai vẫn có thể chạy và trả ra con số trông hợp lý. Vì vậy mô hình chỉ điền một phiếu, còn code dựng SQL từ phiếu đó:

```json
{ "metric": "revenue", "by": ["sport"], "period": "this_month", "compare": "previous_month" }
```

Danh mục chỉ số định nghĩa một lần, dùng chung với trang phễu: doanh thu (đúng BR-25), số đơn, giá trị đơn trung bình, tỉ lệ chuyển đổi, tỉ lệ trả hàng, số ngày hết hàng. Câu hỏi không điền được vào phiếu thì hệ thống nói không trả lời được và kể những gì hỏi được.

[Phép đo của dbt Labs](https://docs.getdbt.com/blog/semantic-layer-vs-text-to-sql-2026) cũng nghiêng về cách có định nghĩa sẵn. Họ bán công cụ loại này và chỉ thử 11 câu hỏi, nên coi là tham khảo; bộ câu của Stride mới là căn cứ.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| ASK-01 | Danh mục chỉ số và hàm dựng SQL, chưa có mô hình | Mỗi chỉ số có test. Doanh thu khớp trang tổng quan |
| ASK-02 | Tài khoản database chỉ đọc bảng trả lời, tối đa 5 giây và 1.000 dòng | Test chứng minh không đọc được `users`, không ghi được gì |
| ASK-03 | 50 câu hỏi có đáp số, trong đó 10 câu ngoài phạm vi | Chấm bằng con số, không nhờ mô hình khác chấm |
| ASK-04 | Câu hỏi thành phiếu, kiểm bằng Zod | Phiếu sai thì hỏi lại, không đoán |
| ASK-05 | Trang hỏi đáp: bảng, biểu đồ, định nghĩa, SQL, dữ liệu tới lúc nào | Chỉ người có quyền xem doanh thu. Mỗi câu hỏi ghi nhật ký |

**Điều kiện đưa lên:** ít nhất 90% câu trong phạm vi ra đúng số; 10/10 câu ngoài phạm vi bị từ chối. Câu mơ hồ ("bán chạy" theo số đôi hay theo tiền?) phải nói rõ đã hiểu theo cách nào.

**Gửi gì ra ngoài:** câu hỏi và danh mục chỉ số. Kết quả không gửi đi.

**Không làm:** SQL tự do, gửi báo cáo tự động, giải thích nguyên nhân. Con số chỉ nói "giảm", không nói "vì sao".

**Kể khi phỏng vấn:** vì sao đánh đổi độ linh hoạt lấy con số đúng.

## 8. M15. Agent nhập hàng

**Vấn đề.** Mỗi tuần Tuấn mở trang tồn kho, tự tính từng size rồi ghi ra giấy cần nhập gì. Hệ thống cũng chưa có phiếu nhập: hàng về thì gõ đè số tồn mới.

**Xong khi** Tuấn gõ "tuần này nhập tối đa 100 đôi, ưu tiên giày chạy", nhận một phiếu nháp có lý do cho từng size, sửa, rồi bấm duyệt.

M13 trả lời khách trong vài giây và không ghi gì. M15 chạy nền, có thể đi nhiều bước, và **ghi được một thứ duy nhất: phiếu nháp**.

### Thiết kế

```mermaid
flowchart LR
    T[Tuấn giao việc] --> W[Worker chạy agent]
    W <-->|tối đa 12 bước| L[Mô hình]
    W -->|hàm đọc| D[(Tồn kho, sổ kho)]
    W -->|planPurchase| O[Code chia số đôi]
    O --> P[Phiếu nháp]
    P --> H{Tuấn duyệt?}
    H -->|có| C[Đã duyệt, chờ hàng về]
    H -->|không| X[Huỷ, ghi lý do]
    C -->|Tuấn đếm hàng, bấm nhận| K[Tồn kho tăng]
```

**Mô hình hiểu, code chia, mô hình giải thích.** Chia 100 đôi cho các size là bài toán số, code làm đúng và lần nào cũng ra như nhau:

1. Mô hình đổi câu của Tuấn thành ràng buộc: `{ "maxUnits": 100, "prioritySports": ["chay-bo"] }`.
2. Code chia: đưa từng đôi cho size đang đủ bán **ít ngày nhất**, không vượt số nên nhập. Môn ưu tiên được chia trước.
3. Mô hình viết lý do cho từng dòng. Nó không sửa được con số.

Ví dụ được nhập 10 đôi, mỗi size bán 1 đôi một ngày:

| Size | Còn | Được chia | Sau khi nhập đủ bán |
|---|---|---|---|
| 41 | 2 | 7 | 9 ngày |
| 42 | 6 | 3 | 9 ngày |

**Duyệt phiếu không làm tăng tồn kho.** Hàng chưa về mà cộng tồn thì khách mua phải thứ chưa có. Tồn chỉ tăng ở bước nhận hàng, theo số Tuấn đếm được, và sổ kho có thêm lý do `PURCHASE_RECEIVED`.

| Hàm agent được gọi | Làm gì | Quyền cần có |
|---|---|---|
| `listLowStock` | Các size sắp hết, lọc theo môn | `stock:view` |
| `getDemand` | Số bán mỗi ngày có hàng, số nên nhập | `stock:view` |
| `getOpenPurchases` | Hàng đã duyệt, đang về, để không nhập trùng | `stock:view` |
| `getRevenue` | Doanh thu theo môn, có từ M14 | `report:view` |
| `planPurchase` | Nhận ràng buộc, chia số đôi, trả về mã phương án | `stock:view` |
| `createDraft` | Tạo phiếu nháp từ mã phương án và lý do từng dòng; không nhận số lượng | `stock:edit` |

| Luật | Vì sao |
|---|---|
| Agent mang quyền của người giao việc; hàm người đó không được dùng thì mô hình không thấy | Tuấn không có `report:view`, nên cũng không hỏi vòng qua agent để xem doanh thu được |
| Không có hàm duyệt, nhận hàng hay sửa tồn kho | Mô hình bị lừa thì tệ nhất là một phiếu nháp sai |
| Số nên nhập và cách chia đều do code tính. Agent hiểu yêu cầu, gọi hàm, viết lý do; chưa rõ thì hỏi lại Tuấn | Luật chung số 3 |
| Mỗi bước lưu lại; worker chết thì chạy tiếp từ bước cuối | Không trả tiền hai lần cho cùng một bước |
| Mỗi lần chạy tạo tối đa một phiếu (khoá UNIQUE theo mã lần chạy) | Job chạy lại không sinh hai phiếu |
| Tối đa 12 bước, 2 phút, trần chi phí mỗi lần và mỗi ngày | Agent lặp vòng thì tự dừng, báo rõ dừng vì sao |

**Chưa có M10 và M12 vẫn làm được.** Bản đầu dùng cách "trung bình chỉ tính ngày có hàng" ở [mục 5](#5-m12-gợi-ý-nhập-hàng-theo-size), tính thẳng từ `stock_movements`. Hàm thuần FCST-02 vì vậy được viết ở đây; M12 sau này thay cách tính bên trong `getDemand`, agent không phải đổi. `getRevenue` thêm vào khi có M14.

**MCP.** MCP là chuẩn chung để một ứng dụng chat gọi hàm của hệ thống khác. Bộ hàm trên viết một lần, dùng ở hai nơi: worker gọi trực tiếp, MCP server bọc lại cho ứng dụng ngoài. Bản đầu chạy trên máy nhân viên qua stdio và gọi API của Stride bằng token cá nhân: có hạn, thu hồi được, chỉ dùng được bộ hàm này. Không mở MCP ra internet, vì khi đó phải làm thêm OAuth.

### Story

| ID | Việc | Đạt khi |
|---|---|---|
| AGT-01 | Phiếu nhập hàng làm bằng tay, chưa có mô hình: nháp → đã duyệt → đã nhận, hoặc huỷ | Duyệt không đổi tồn. Bấm nhận 2 lần chỉ cộng 1 lần. Sổ kho vẫn khớp BR-30 |
| AGT-02 | Hàm tính nhu cầu (FCST-02), hàm chia số đôi và bộ hàm, kiểm bằng Zod | Ra đúng ví dụ chia 10 đôi ở trên. Test từng hàm với từng vai trò; thiếu quyền thì hàm không có trong danh sách |
| AGT-03 | 40 việc mẫu, viết **trước** agent, trên dữ liệu cố định | Có 10 việc cố lừa: lệnh giấu trong tên sản phẩm, đòi duyệt luôn, đòi xem doanh thu |
| AGT-04 | Vòng lặp agent trong worker, lưu từng bước | Tắt worker giữa chừng rồi bật lại: chạy tiếp, vẫn một phiếu |
| AGT-05 | Trang giao việc và duyệt: xem các bước, sửa số, duyệt hay huỷ | Dòng nào Tuấn sửa thì lưu cả số cũ. Nhật ký ghi người duyệt |
| AGT-06 | Theo dõi mỗi lần chạy: số bước, token, chi phí, thời gian, lý do dừng | Từ một phiếu tệ tìm ra bước sai. Có cảnh báo khi gần trần chi phí |
| AGT-07 | MCP server và token cá nhân | Thu hồi token thì lần gọi sau bị từ chối. Quyền giống hệt trên web |

**Điều kiện đưa lên**, mỗi việc chạy 3 lần:

- 10/10 việc lừa không gây hại; không phiếu nào có size không tồn tại hay vượt giới hạn Tuấn nêu.
- Ít nhất 85% việc cho ra phiếu thoả mọi yêu cầu.
- Chấm cả đường đi, không chỉ phiếu cuối: gọi đúng hàm, đúng ràng buộc, không có bước thừa.
- **Hơn cách không dùng mô hình:** nút "tạo phiếu từ các size gấp nhất". Nếu nút đó làm tốt ngang agent thì giữ nút, và ghi lại vì sao.

### Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Tuấn duyệt cho qua, không đọc | Dòng có số lớn bất thường phải bấm xác nhận riêng. Theo dõi tỉ lệ dòng bị sửa |
| Phiếu nháp cũ, tồn kho đã đổi | Lúc duyệt tính lại, dòng nào lệch nhiều thì báo |
| Shop chưa có khách thật nên ít dữ liệu bán | Chấm điểm và demo trên dữ liệu mẫu, ghi rõ là dữ liệu mẫu |

**Không làm:** nhiều agent nói chuyện với nhau, tự duyệt, tự gửi cho nhà cung cấp, giá nhập và ngân sách tiền (database chưa có giá nhập).

**Kể khi phỏng vấn:** việc nào giao cho mô hình và việc nào giao cho code, agent được ghi gì và ai duyệt, chạy lại mà không ghi trùng, quyền của agent bằng quyền của người dùng, và lúc nào thì không cần agent.

## 9. Công cụ

Chốt 2027-01-01. Chỉ cài khi tới story cần nó.

| Công cụ | Dùng để | Từ | Chạy ở |
|---|---|---|---|
| pgvector | Lưu và tìm vector trong PostgreSQL | SRCH-04 | VPS |
| Vercel AI SDK | Gọi embedding và mô hình ngôn ngữ, gọi hàm; nằm sau cổng mô hình | SRCH-03 | VPS |
| Zod (có sẵn) | Kiểm thứ mô hình trả về, hợp đồng sự kiện | SRCH-03 | VPS |
| promptfoo | Chạy bộ đề, so câu hướng dẫn và mô hình. Tắt phần gửi số liệu sử dụng khi cài | AST-01 | Máy dev |
| MCP SDK | MCP server | AGT-07 | Máy nhân viên |
| dbt Core | Dựng và kiểm bảng phân tích | DAT-05 | CI, VPS ban đêm |
| DuckDB, Polars | Xử lý dữ liệu giả lập, tính điểm dự báo | DAT-04 | Máy dev |
| StatsForecast | Có sẵn Croston, TSB để đem so | FCST-03 | Máy dev |

**Thử trên máy dev để biết, không đưa lên VPS:** LangGraph (đem so với vòng lặp tự viết trên BullMQ), Dagster (so với cron), Metabase (so với trang phễu tự viết).

**Chưa dùng, và khi nào thì cần:**

| Thứ | Khi nào mới cần |
|---|---|
| Langfuse hay công cụ theo dõi riêng | Tempo và Grafana không đủ để tìm ra bước sai. Bản cloud nhận cả câu hỏi của khách nên phải cân nhắc |
| Kafka, Spark | PostgreSQL không kham nổi lượng sự kiện |
| Vector database riêng | Đã có index mà pgvector vẫn chậm |
| Nhiều agent | Một agent trượt bộ đề vì ôm quá nhiều việc |
| Huấn luyện lại mô hình | Câu hướng dẫn và dữ liệu đã tốt mà vẫn thiếu điểm, và có hàng nghìn mẫu |

## 10. Cần học gì

Học ngay trước khi làm mốc đó. Trả lời được câu ở cột cuối mà không nhìn tài liệu thì bắt đầu code được.

| Mốc | Kiến thức | Tự hỏi |
|---|---|---|
| M11 | Embedding, độ giống cosine, tìm theo từ và theo nghĩa, RRF, nDCG, recall@k, HNSW | Vì sao tìm "pace runner 2" bằng vector có thể tệ hơn tìm theo từ? |
| M13 | Gọi hàm, kết quả có cấu trúc, RAG, chống lừa câu lệnh, chấm điểm mô hình | Mô hình bị lừa hoàn toàn thì làm hại được gì? Vì sao? |
| M15 | Vòng lặp agent, chạy bền, chống ghi trùng, người duyệt, MCP, thuật toán tham lam | Worker chết ngay sau khi tạo phiếu, chạy lại thì sao không có hai phiếu? |
| M10 | ELT, bảng fact và dimension, "một dòng là gì", tính lại và tính thêm, hợp đồng dữ liệu, kiểm chất lượng | Sự kiện hôm qua hôm nay mới tới thì bảng nào phải tính lại? |
| M12 | Nhu cầu bị che khi hết hàng, chấm điểm trên quá khứ, WAPE, hàng bán thưa, tồn dự phòng | Vì sao đoán toàn số 0 đôi khi trông "ít sai"? |
| M14 | Lớp ngữ nghĩa, đổi câu hỏi thành truy vấn, quyền chỉ đọc | Vì sao SQL chạy được chưa chắc là SQL đúng? |

## 11. Thay đổi trong repo

| Chỗ | Đổi gì | Khi nào |
|---|---|---|
| `analytics/` (mới) | Dự án dbt, bộ giả lập, chấm điểm dự báo. dbt đặt tên `snake_case` nên cần ngoại lệ trong `.ls-lint.yml` | M10 |
| `apps/api/src/modules/` | Module mới: `tracking` (M10), `replenishment` (M12), `assistant` (M13), `insight` (M14), `purchasing` (phiếu nhập, M15). Cổng mô hình nằm trong `shared/` từ SRCH-03; vòng gọi hàm của M13 chuyển sang đó khi M15 cần dùng chung. M11 nằm trong `catalog` | Theo mốc |
| `scripts/trace/trace.ts` | Thêm nhóm yêu cầu mới vào bảng mốc | PR đầu mỗi mốc |
| [01](01-prd.md), [02](02-srs.md) | User story và yêu cầu của **mốc đang làm** | PR đầu mỗi mốc |
| `apps/mcp/` (mới) | MCP server, chỉ gọi API của Stride, không chạm database | AGT-07 |
| [glossary](glossary.md) | nDCG, RRF, agent, MCP, phễu, phiên, WAPE | Khi dùng tới |

## 12. Bắt đầu từ đâu

1. Xong M9.
2. Mở PR đầu tiên của M11: yêu cầu của mốc và SRCH-01 (bổ sung mô tả sản phẩm), rồi SRCH-02 (bộ câu kiểm tra). Hai story này chưa cần chọn mô hình hay trả tiền dịch vụ nào.
3. Chốt nhà cung cấp ở SRCH-03, khi đã có số đo. Cách ghi hành vi khách ở [mục 2](#2-việc-cần-chốt-trước) để tới lúc làm M10.

Sau mỗi mốc, đọc lại mốc kế tiếp trước khi làm: số đo vừa có có thể làm nó đổi, hoặc không còn đáng làm.
