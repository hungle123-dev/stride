# ADR-0019: API chia theo module nghiệp vụ

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-24
- **Story:** REF-15

## Bối cảnh

- [ADR-0002](0002-mvc-service.md) chia `apps/api/src` theo tầng và [03. Kiến trúc](../03-architecture.md) mục 6 đã hẹn: trên khoảng 10 nhóm tính năng thì xếp lại theo module.
- Nay đã có chín nhóm (tài khoản, catalog, giỏ, đơn, cổng thanh toán, đánh giá, yêu thích, thông báo, sức khoẻ), và đợt Studio thêm mã giảm giá, tổng quan doanh thu. Một thay đổi về đơn hàng phải mở file ở sáu thư mục, mỗi thư mục trộn chín nhóm.
- Không có gì ngăn một service gọi thẳng repository của nhóm khác, nên ranh giới giữa các nhóm chỉ nằm trong đầu người viết.

## Các lựa chọn đã cân nhắc

1. **Giữ thư mục theo tầng**: không tốn công, nhưng hai vấn đề trên còn nguyên.
2. **Chia theo module, trong module vẫn chia tầng**: một nhóm nằm một chỗ; luật tầng cũ giữ nguyên; thêm luật giữa các module.
3. **Tách thành nhiều package trong monorepo**: ranh giới cứng hơn, nhưng thêm cấu hình build, Dockerfile và Prisma Client dùng chung; chưa đáng với một API một tiến trình.

## Quyết định

Chọn **phương án 2**.

- `src/modules/<module>/` gồm `index.ts` và chỉ những thư mục cần trong số `http/`, `services/`, `repositories/`, `models/`, `jobs/`, `queues/`, `infra/`. `src/shared/` dùng cùng tên thư mục.
- Module: `account`, `audit` (nhật ký thao tác, từ ADM-12), `catalog`, `cart`, `order` (đơn và nghiệp vụ thanh toán, hoàn tiền; hai phần gọi lẫn nhau nên ở chung), `payment` (chỉ cổng VNPay: ký và gọi HTTP), `review`, `favorite`, `notification`, `dashboard` (tổng quan của trang quản trị), `health`.
- Module khác chỉ được import qua `index.ts`. `index.ts` được công bố thẳng hàm của repository (đổi ngày 2026-12-29): một dòng công bố lại ở service không thêm luật nào, và ranh giới module đã do luật "chỉ qua `index.ts`" giữ.
- `shared/` không import module nào. Không có import vòng; chiều phụ thuộc hiện tại là `notification → order → {cart, catalog, account, payment}`, `cart`, `favorite`, `review → catalog`, `dashboard → {order, catalog, review}`. Vì vậy sự kiện outbox (kiểu và lệnh ghi) thuộc `order`, còn module thông báo đọc chúng.
- `routes.ts` lắp router của các module và chặn `/admin` (`authenticate`, `requireRole('ADMIN')`) **trước** mọi router, nên không route quản trị nào của module nào thiếu kiểm tra quyền.

## Hệ quả

- (+) Đọc một tính năng chỉ cần một thư mục; ranh giới giữa các nhóm được `dependency-cruiser` kiểm tra.
- (−) Đường dẫn import dài hơn; thêm `index.ts` phải giữ. Truy vấn của nhóm này cần dữ liệu của nhóm kia phải đi qua một dòng công bố ở `index.ts`.
- (−) Import qua `index.ts` nạp cả router của module vào tiến trình worker; không ảnh hưởng hành vi.
