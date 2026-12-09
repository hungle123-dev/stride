# ADR-0007: Tiền là số nguyên VND

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: BR-01, BR-14

## Bối cảnh
Chỉ có VND; VND không có đơn vị lẻ. `double` gây sai số làm tròn.

## Các phương án
`double` (sai số) · `BigDecimal` + currency (đúng nhưng dài dòng, khi chỉ có một tiền tệ) · **`long` số đồng VND trong record `Money`**.

## Quyết định
`sharedkernel.domain.Money(long vnd)`, không âm, phép toán dùng `Math.addExact`/`multiplyExact` (tràn số thì ném lỗi). Cột DB là `bigint`. JSON là số nguyên (`2900000`); định dạng hiển thị là việc của frontend.

## Hệ quả
(+) Đơn giản, chính xác, nhanh. (−) Hỗ trợ đa tiền tệ sau này sẽ là thay đổi lớn (đã ghi ở mục Ngoài phạm vi).
