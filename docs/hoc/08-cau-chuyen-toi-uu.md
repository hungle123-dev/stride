# 08. Câu chuyện tối ưu

Một luật xuyên suốt: **đo trước, tìm đúng chỗ nghẽn, thêm đúng một thứ, đo lại.** Đo không thấy lợi thì bỏ và ghi lại. Số liệu đầy đủ ở [11-nhat-ky-hieu-nang.md](../11-nhat-ky-hieu-nang.md).

Số trên máy dev chỉ để so trước và sau trong cùng máy. Số trên VPS (2 vCPU, 4 GB) mới là sức thật.

## Mở đầu: mốc gốc

Dựng 200.000 đơn, 20.000 khách, rồi tăng dần người dùng ảo tới khi hỏng.

> Gãy ở **120 người dùng**, trần khoảng **270 request/giây**. PostgreSQL và API cùng ăn hết 2 nhân.

`pg_stat_statements` chỉ ra câu tốn nhất: đếm số cho bộ lọc, danh sách sản phẩm, doanh thu.

**Bài học:** không đoán. Bảng câu lệnh tốn thời gian chỉ đúng chỗ.

## Chặng 1: index

| Câu | Trước | Sau |
|---|---|---|
| Danh sách đơn mới nhất | 66 ms | 0,1 ms |
| Doanh thu 30 ngày | 183 ms | 147 ms |

Điểm gãy **không đổi**. Hơn nửa thời gian database là danh mục công khai, mà đếm facets thì index không giúp: phải đếm thật mọi dòng khớp.

**Bài học:** index giúp **tìm** ít dòng trong nhiều dòng. Việc phải đọc gần hết thì index vô ích.

## Chặng 2: gộp truy vấn

Một request bộ lọc chạy 8 câu đếm song song, chiếm cả pool 10 kết nối. Gộp thành một câu: 70 → 86 request/giây, mỗi request dùng 3 kết nối.

**Bài học:** `Promise.all` không miễn phí. Mỗi câu song song là một kết nối.

## Chặng 3: cache trên Redis

Mọi khách hỏi cùng vài câu.

> 120 → **200 người dùng**, 270 → **540 request/giây**. p95 ở 200 người: 1305 → 195 ms. Trúng cache 93%.

Chỗ nghẽn **chuyển** sang một tiến trình Node: API dùng 98% một nhân, PostgreSQL 39%.

**Bài học:** gỡ một chỗ nghẽn thì chỗ nghẽn tiếp theo lộ ra.

## Chặng 4: thêm bản API thứ hai (không lợi)

Node chạy trên một nhân, vậy chạy hai? p95 195 → **639 ms**. API, PostgreSQL, Nginx vẫn chia nhau đúng 2 nhân: thêm tiến trình không thêm CPU. **Không giữ.**

**Bài học:** mở rộng ngang chỉ có ích khi còn tài nguyên rảnh.

## Chặng 5: mở bán, 1.000 người tranh 100 đôi

Đúng 100 đơn ngay từ đầu (nhờ câu `UPDATE` có điều kiện), nhưng người đang xem hàng bị chậm 4–6 giây.

| Thay đổi (cộng dồn) | Mua p95 | Người xem p99 |
|---|---|---|
| Ban đầu | 5–6 s | 4–6 s, mất 23–48 kết nối |
| Tăng `worker_connections` của Nginx | 4,6–5,5 s | ~4 s, hết mất kết nối |
| Hết hàng thì trả lời bằng một câu đọc | 3,9–5 s | 2–4,7 s |
| Tối đa 5 lượt mua cùng lúc | 2,8–3,6 s | **0,6–1,4 s** |

Giới hạn số việc chạy cùng lúc làm **mọi người** nhanh hơn: kết nối không bị giành nhau, người chờ thì chờ trong bộ nhớ.

**Bài học:** tính đúng và chịu tải là hai bài toán riêng. Xếp hàng ở cửa rẻ hơn chen nhau bên trong.

## Chặng 6: đo trên VPS thật

> NFR-01 đạt. 160 người dùng còn êm, gãy ở 200, trần **464 request/giây**.

Máy dev không thấy được hai thứ:

- **30 lỗi 500 lúc mở bán** do Nginx hết file descriptor: Docker trên VPS cho 1.024 file mỗi tiến trình, máy dev cho hơn một triệu.
- **Đăng nhập dồn** làm cả shop chậm: 80 lượt/giây thì người đang xem chờ 3,2 giây. Thủ phạm là argon2.

Bật đủ worker, log, trace thì trần còn **324 request/giây**. Nhìn thấy hệ thống cũng tốn tài nguyên.

**Bài học:** đo trên đúng máy sẽ chạy thật.

## Chặng 7: dữ liệu lớn (1 triệu đơn)

| Việc | Trước | Sau | Kỹ thuật |
|---|---|---|---|
| Doanh thu 60 ngày | 164 ms | 104 ms | Cột `delivered_at` + index, đọc từ index |
| Hàng bán chạy | 142 ms | 77 ms | Cùng cột |
| Doanh số 180 ngày | 116 ms | 8 ms | Bảng tổng theo ngày, tính sẵn |
| Tìm đơn thu hai lần | 132 ms | 46 ms | Index một phần |

Chuyện index một phần đáng nhớ: index `WHERE status = 'SUCCEEDED'` có rồi mà câu do Prisma sinh vẫn 171 ms. Prisma gửi trạng thái dưới dạng **tham số**, PostgreSQL không chứng minh được câu khớp điều kiện của index. Viết SQL với hằng số thì dùng được.

**Đo rồi không làm:**

- *Phân trang keyset:* trang 1.000 từ 8 xuống 1,5 ms, nhưng mất số trang, và phần tốn thật là câu đếm tổng (64–110 ms) mà keyset không đụng tới.
- *Chia bảng nhật ký theo tháng:* không truy vấn nào nhanh hơn, vì trang nhật ký không lọc theo ngày.

**Bài học:** kỹ thuật nổi tiếng không tự động có lợi cho bài toán của mình.

## Chặng 8: chịu tải

**Nginx giữ danh mục 2 giây.** 1.032 → **14.718 request/giây**, p95 27 → 2,6 ms. Request trúng không tới API.

Đánh đổi: khách có thể thấy giá cũ tối đa vài giây.

**Giới hạn lượt băm mật khẩu.** 80 lượt đăng nhập/giây: người xem p95 **6,4 s → 0,1–1 s**. Đổi lại, nhiều người đăng nhập bị từ chối hơn (503).

**Bài học:** quá tải thì phải chọn hi sinh gì. Ở đây: thà từ chối bớt đăng nhập còn hơn cả shop đứng.

**Gửi email song song.** 200 thư: **138 s → 25 s** (5 thư cùng lúc, giữ kết nối SMTP, trần 8 thư/giây).

## Chặng 9: nhiều bản

- Giới hạn đồng thời chuyển sang Redis, để hai bản API cùng tuân một con số.
- Hai bản hơn khoảng 10–15% trên máy dev. Mặc định vẫn một.
- **Deploy không gián đoạn API:** lỗi 502 khi deploy dưới tải từ 34–431 xuống **0**. Còn 5–40 request hỏng do Nginx được tạo lại.
- **PgBouncer:** không khác biệt, tốn thêm CPU. Không giữ: hệ thống mới dùng khoảng 30 trên 100 kết nối.

## Tóm một bảng

| Kỹ thuật | Giữ? | Vì sao |
|---|---|---|
| Index theo câu chậm | Giữ | Đo thấy lợi |
| Cache Redis, cache Nginx | Giữ | Lợi lớn nhất |
| Giới hạn đồng thời, hàng chờ | Giữ | Cứu người không liên quan |
| Bảng tính sẵn | Giữ | Số ngày cũ không đổi |
| Nhiều bản API | Để sẵn, mặc định 1 | Máy 2 nhân |
| Keyset, partition, PgBouncer | Bỏ | Đo không thấy cần |

## Còn để ngỏ

- Lúc giữ tải 15 phút trên VPS từng có 0,7–3,7% lỗi, chưa xác định được là lỗi gì.
- Chưa đo lúc VPS hết CPU credit, chưa đo đường đi qua Cloudflare.
- Muốn đi xa hơn thì cần thêm nhân CPU: mọi chỗ nghẽn còn lại là CPU.

## Tự kiểm tra

1. Vì sao thêm bản API thứ hai làm chậm đi, mà sau này lại nhanh hơn một chút?
2. Cache làm chỗ nghẽn chuyển đi đâu? Làm sao biết?
3. Vì sao giới hạn còn 5 lượt mua cùng lúc lại làm người mua nhanh hơn?
