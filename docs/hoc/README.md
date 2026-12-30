# Đọc hiểu Stride

Bộ này giải thích cửa hàng **chạy thế nào và vì sao**, đi từ việc người dùng làm tới dòng code. Muốn tra một con số, một mã lỗi, một cột database thì xem [bộ tra cứu](#tra-cứu).

## Thứ tự đọc

| Chương | Trả lời câu hỏi |
|---|---|
| [00. Bản đồ](#bản-đồ) (trang này) | Có những gì, ai nói chuyện với ai |
| [01. Mua sắm](01-mua-sam.md) | Lọc, tìm, cache, giỏ hàng |
| [02. Tài khoản](02-tai-khoan.md) | Đăng nhập, giữ phiên, phân quyền |
| [03. Đặt hàng và mở bán](03-dat-hang.md) | Không bán lố, không đặt trùng |
| [04. Thanh toán](04-thanh-toan.md) | VNPay, IPN trùng và trễ, đối soát |
| [05. Sau khi mua](05-sau-khi-mua.md) | Trạng thái đơn, hoàn tiền, trả hàng |
| [06. Quản trị](06-quan-tri.md) | Sửa đè, nhật ký, báo cáo |
| [07. Việc nền và vận hành](07-viec-nen-va-van-hanh.md) | Email, outbox, deploy, sự cố |
| [08. Câu chuyện tối ưu](08-cau-chuyen-toi-uu.md) | Đo gì, sửa gì, được bao nhiêu |
| [09. Lỗi đã gặp](09-loi-da-gap.md) | Sai ở đâu, rút ra gì |

Chương 03 và 04 là lõi. Nếu chỉ có ít thời gian, đọc hai chương đó rồi tới 08.

## Bản đồ

```mermaid
flowchart LR
    B[Trình duyệt<br/>React] --> N[Nginx]
    N --> A[API<br/>Express]
    A --> P[(PostgreSQL<br/>nguồn sự thật)]
    A --> C[(Redis cache)]
    A --> Q[(Redis<br/>hàng đợi, bộ đếm)]
    W[Worker] --> P
    W --> Q
    W --> M[Máy chủ thư]
    W <--> V[VNPay]
    V --IPN--> A
    A --> R2[(R2: ảnh, sao lưu)]
```

| Thành phần | Giữ gì | Mất nó thì sao |
|---|---|---|
| PostgreSQL | Mọi dữ liệu thật | Cửa hàng dừng |
| Redis cache | Bản sao danh mục | Chậm hơn |
| Redis hàng đợi | Job email, bộ đếm giới hạn | Email chờ trong outbox |
| Worker | Không giữ gì | Email, huỷ đơn quá hạn chậm lại |

## Một request đi qua đâu

```
routes → controllers → services → repositories → PostgreSQL
             │             │
           Zod          models (luật thuần)
```

| Tầng | Được làm | Không được làm |
|---|---|---|
| routes | Gắn URL với middleware | Luật nghiệp vụ |
| controllers | Đọc request, gọi service, trả response | Luật nghiệp vụ |
| services | Luật, transaction | Biết HTTP, chạm Prisma |
| repositories | Truy vấn | Luật nghiệp vụ |
| models | Hàm thuần: tiền, giá, máy trạng thái | Import tầng khác |

Code chia theo **module** (`account`, `catalog`, `cart`, `order`, `payment`…), mỗi module có đủ các tầng và chỉ lộ ra qua `index.ts`. Luật này được kiểm tự động trong CI, không dựa vào trí nhớ.

## Bảy thứ gặp khắp nơi

| Thứ | Là gì | Ví dụ |
|---|---|---|
| Transaction | Một nhóm thay đổi: được hết hoặc không gì cả | `runInTransaction` |
| Khoá dòng | Người sau đợi người trước xong | `withUserLock`, `lockOrder` |
| UPDATE có điều kiện | Kiểm và sửa trong một bước | `WHERE stock >= qty` |
| Phiên bản | Phát hiện người dùng đang nhìn dữ liệu cũ | `version` |
| Idempotency | Làm hai lần cũng như một lần | `Idempotency-Key`, `jobId` |
| Outbox | Ghi "cần làm" cùng transaction, làm sau | `outbox_events` |
| `AppError` | Lỗi nghiệp vụ có mã | `OUT_OF_STOCK` |

## Tự chạy

```sh
pnpm infra:up      # PostgreSQL, Redis, Mailpit
pnpm db:migrate
pnpm db:seed
pnpm dev           # API :3000, worker, web :5173
```

Email gửi ra xem ở `http://localhost:8025`. Muốn hiểu một luật, tìm mã yêu cầu của nó (ví dụ `FR-ORD-02`) trong `apps/api/tests/`: tên test ghi rõ luật.

## Tra cứu

| Cần | Xem |
|---|---|
| Vì sao làm sản phẩm này | [01. PRD](../01-prd.md) |
| Luật nghiệp vụ, yêu cầu | [02. SRS](../02-srs.md) |
| Kiến trúc | [03](../03-architecture.md) |
| Bảng, cột, index | [04. Database](../04-database.md) |
| Endpoint, mã lỗi | [05. API](../05-api.md), [openapi.json](../openapi.json) |
| Bảo mật | [06](../06-security.md) |
| Kiểm thử | [07](../07-test-plan.md) |
| Vận hành, runbook | [08](../08-operations.md) |
| Quy ước code | [10](../10-quy-uoc-code.md) |
| Số đo hiệu năng | [11](../11-nhat-ky-hieu-nang.md) |
| Vì sao chọn cách này | [ADR](../adr/README.md) |
| Thuật ngữ | [glossary](../glossary.md) |
