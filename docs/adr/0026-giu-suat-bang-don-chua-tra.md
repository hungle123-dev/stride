# ADR-0026: Đợt mở bán giữ suất bằng đơn chưa trả tiền

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** DROP-01

## Bối cảnh

Đợt mở bán có ít đôi và rất nhiều người bấm cùng lúc. Người bấm được phải giữ được đôi giày trong lúc trả tiền, người không trả phải nhả ra.

## Các lựa chọn đã cân nhắc

1. **Đơn chưa trả là suất giữ:** bấm mua là tạo đơn `ONLINE`, trừ kho ngay; quá 15 phút chưa trả thì job sẵn có huỷ đơn và trả kho (BR-14).
2. **Bảng giữ suất riêng:** khách giữ suất rồi mới đặt đơn. Thêm một máy trạng thái, một job hết hạn và một nơi nữa giữ số lượng.
3. **Qua giỏ như mua thường:** không giữ được gì trong lúc khách điền thông tin.

## Quyết định

- Chọn cách 1. Số lượng mở bán là tồn kho của các size; database vẫn là nơi duy nhất quyết định còn hay hết (ADR-0005).
- Chỉ trả bằng VNPay, để giữ suất luôn có hạn.
- Mỗi tài khoản một đơn mỗi đợt, kể cả đơn đã huỷ, để không giữ suất lặp lại.
- Từ lúc tạo đợt tới giờ đóng, phối màu không bán qua giỏ.
- Mỗi tiến trình API chỉ cho nửa pool database chạy lượt mua cùng lúc; lượt đến sau xếp hàng, không giữ kết nối (số đo ở [11](../11-nhat-ky-hieu-nang.md#mở-bán-2026-12-26)).

## Hệ quả

- (+) Không thêm job, bảng giữ suất hay bộ đếm thứ hai.
- (−) Người huỷ đơn hay trả trễ không mua lại được trong đợt đó.
- (−) Một người lập nhiều tài khoản vẫn mua được nhiều đôi.
