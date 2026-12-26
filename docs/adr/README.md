# Architecture Decision Records

Mỗi ADR ghi lại **một** quyết định kiến trúc: bối cảnh lúc đó, các lựa chọn đã cân nhắc, quyết định và cái giá phải trả. ADR đã "Chấp nhận" thì không sửa nội dung; muốn đổi quyết định thì viết ADR mới thay thế nó. Mẫu: [0000-template.md](0000-template.md).

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-technology-stack.md) | Express + React + TypeScript + Prisma + PostgreSQL | Chấp nhận |
| [0002](0002-mvc-service.md) | MVC + Service, chia thư mục theo tầng | Chấp nhận (phần Repository thay bởi 0008) |
| [0003](0003-product-colorway-sku.md) | Sản phẩm ba tầng: Product → Colorway → Sku | Chấp nhận |
| [0004](0004-tien-la-so-nguyen-vnd.md) | Tiền là số nguyên VND | Chấp nhận |
| [0005](0005-chong-ban-qua-ton-kho.md) | Chống bán quá tồn kho bằng UPDATE có điều kiện | Chấp nhận (kiểm chứng ở M3) |
| [0006](0006-monorepo-pnpm.md) | Monorepo pnpm workspace | Chấp nhận |
| [0007](0007-xac-thuc-jwt-refresh-token.md) | JWT ngắn hạn + refresh token xoay vòng | Chấp nhận |
| [0008](0008-tang-repository.md) | Tách tầng Repository khỏi Service | Chấp nhận |
| [0009](0009-frontend-chia-theo-tinh-nang.md) | Frontend chia theo tính năng | Thay thế bởi 0016 |
| [0010](0010-khong-dung-thu-vien-hieu-ung.md) | Không dùng thư viện hiệu ứng ở trang khách | Thay thế bởi 0018 |
| [0011](0011-outbox-va-hang-doi-bullmq.md) | Outbox trong PostgreSQL, hàng đợi BullMQ trên Redis | Chấp nhận |
| [0012](0012-cong-thanh-toan-gia-lap.md) | Cổng thanh toán giả lập, URL và webhook ký HMAC | Thay thế bởi 0013 |
| [0013](0013-vnpay-sandbox.md) | Thanh toán online qua VNPay (sandbox) | Chấp nhận |
| [0014](0014-deploy-vps-docker-compose.md) | Deploy lên một VPS bằng Docker Compose, sau Cloudflare và Nginx | Chấp nhận |
| [0015](0015-giao-dien-stride-mono.md) | Token giao diện Stride Mono, font tự host qua Fontsource | Thay thế bởi 0017 |
| [0016](0016-frontend-theo-bulletproof-react.md) | Cấu trúc frontend theo Bulletproof React | Chấp nhận (phần `components/ui/` thay bởi 0017) |
| [0017](0017-he-component-studio.md) | Một hệ component theo bản mock Studio | Chấp nhận |
| [0018](0018-chuyen-dong-css.md) | Chuyển động bằng CSS cho hộp thoại, ngăn kéo, phản hồi thao tác | Chấp nhận |
| [0019](0019-api-chia-theo-module.md) | API chia theo module nghiệp vụ, trong module chia tầng | Chấp nhận |
| [0020](0020-tai-anh-thang-len-r2.md) | Ảnh sản phẩm tải thẳng từ trình duyệt lên Cloudflare R2 | Chấp nhận |
| [0021](0021-dem-gioi-han-tren-redis.md) | Đếm giới hạn tần suất trên Redis | Chấp nhận |
| [0022](0022-phan-quyen-theo-vai-tro.md) | Bốn vai trò, bảng quyền trong code, đọc lại vai trò ở mỗi request quản trị | Chấp nhận |
| [0023](0023-cache-danh-muc-tren-redis-rieng.md) | Cache danh mục trên một Redis riêng, khoá theo phiên bản, TTL 30 giây | Chấp nhận |
| [0024](0024-cong-thanh-toan-sau-mot-interface.md) | Cổng thanh toán đứng sau interface `PaymentGateway`, VNPay là một adapter | Chấp nhận |
| [0025](0025-trace-bang-opentelemetry-va-tempo.md) | Trace bằng OpenTelemetry, lưu ở Tempo, nối qua outbox | Chấp nhận |
| [0026](0026-giu-suat-bang-don-chua-tra.md) | Đợt mở bán giữ suất bằng đơn chưa trả tiền | Chấp nhận |

**Dự kiến:** chiến lược tìm kiếm nếu `ILIKE` không đạt NFR-01 (M7).
