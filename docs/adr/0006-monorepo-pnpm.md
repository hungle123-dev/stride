# ADR-0006: Monorepo pnpm workspace, không dùng Turborepo hay Nx

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-22
- **Story:** INF-01

## Bối cảnh

- Có hai ứng dụng: `apps/api` và `apps/web`. Muốn thay đổi cả hai trong một PR (ví dụ thêm trường mới vào API và hiển thị trên web).
- Máy dev đã có pnpm 10.
- Một người làm; thời gian build ngắn (dưới 1 phút).

## Các lựa chọn đã cân nhắc

1. **Hai repo riêng:** tách bạch. Nhược điểm: một thay đổi phải mở hai PR, dễ lệch phiên bản.
2. **pnpm workspace:** một repo, một lockfile; chạy lệnh cho mọi app bằng `--filter`. Nhược điểm: không có cache build.
3. **pnpm + Turborepo hoặc Nx:** có cache, chạy song song theo đồ thị phụ thuộc. Nhược điểm: thêm công cụ và cấu hình mà với 2 app chưa đem lại lợi ích rõ.

## Quyết định

Chọn **pnpm workspace** (`pnpm-workspace.yaml` với `apps/*`); lệnh ở thư mục gốc gọi tới các app bằng `pnpm --filter`. Kiểu dữ liệu dùng chung giữa API và web (nếu cần) đặt trong `packages/contracts` và được sinh từ Zod schema. Chỉ thêm khi có nhu cầu thật.

## Hệ quả

- (+) Một PR cho một tính năng xuyên suốt API và web; một lockfile.
- (−) CI chạy lại mọi thứ mỗi lần, không có cache build.
- **Xem lại khi:** CI chạy quá 10 phút, hoặc có trên 3 package (khi đó thêm Turborepo).
