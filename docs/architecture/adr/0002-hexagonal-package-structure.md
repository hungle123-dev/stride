# ADR-0002: Cấu trúc hexagonal chuẩn, lõi độc lập framework

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: NFR-11, NFR-12 · Chi tiết: [CODE-STRUCTURE.md](../CODE-STRUCTURE.md)

## Bối cảnh
- Mục tiêu Q2: thêm kênh vào (REST, event, job, AI agent) hoặc kênh ra (VNPay, MoMo, GHN) mà không sửa lõi.
- Template nội bộ dùng trước đây có các điểm lệch so với lý thuyết gốc của Cockburn, Evans và Martin:
  1. Gộp adapter đi vào (REST) và adapter đi ra (JPA, API ngoài) chung một thư mục `infrastructure`, làm mất tính đối xứng của hexagon.
  2. Application service gắn Spring (`@Service`, Spring `@Transactional`), nên "lõi" thực ra phụ thuộc framework.
  3. Domain được dùng Lombok và builder để dựng lại đối tượng, che mất cách aggregate được tạo ra hợp lệ.
  4. Repository là port của tầng application thay vì là khái niệm của domain.
  5. Module gọi thẳng use case nội bộ của module khác: không có API công khai (Open Host Service), đổi bên trong module này làm vỡ module kia.
  6. Không phân biệt domain event (nội bộ) với integration event (hợp đồng giữa các module).

## Tiêu chí
Đúng lý thuyết và dễ giải thích khi phỏng vấn · kiểm tra được bằng công cụ · không quá nặng cho một người.

## Các phương án
| Phương án | Ưu | Nhược |
|---|---|---|
| Template nội bộ cũ | Đã quen | 6 điểm lệch ở trên |
| **`api / domain / application(port.in, port.out, service) / adapter(in, out) / config`** | Đối xứng in/out; lõi không phụ thuộc framework; API công khai rõ ràng | Thêm `config` để nối dây bằng `@Bean` |
| Tách Maven module theo tầng × context | Trình biên dịch ép ranh giới | Khoảng 30 Maven module: quá nặng |

## Quyết định
1. Mỗi context gồm `api`, `domain`, `application.port.in`, `application.port.out`, `application.service`, `adapter.in.*`, `adapter.out.*`, `config`.
2. `domain` chỉ dùng JDK + `sharedkernel` (không Lombok). `application` thêm được đúng `jakarta.transaction.Transactional`.
3. Service là class Java thuần, đăng ký bằng `@Bean` trong `config`.
4. Repository interface nằm trong `domain`, cạnh aggregate của nó. Các cổng ra khác nằm trong `application.port.out`.
5. Gọi module khác chỉ qua `<module>.api`, từ một adapter `adapter.out.<module>` (anti-corruption layer).
6. Ép bằng ArchUnit (6 luật) + Spring Modulith `verify()`; riêng "không Lombok ở lõi" ép bằng Checkstyle (Lombok không để lại dấu vết trong bytecode).

## Hệ quả
- (+) Test domain và application không cần Spring; test application bằng fake port, chạy rất nhanh.
- (+) Thêm cổng thanh toán hay kênh AI agent chỉ là thêm adapter.
- (−) Nhiều file hơn kiểu "controller-service-repository"; cần mapper giữa JPA entity và domain.
- (−) Muốn dùng `@Bean` thì phải nhớ đăng ký: test `ModularityTest` + context-load test sẽ bắt lỗi khi quên.

## Xem lại khi
Có > 1 team hoặc ArchUnit liên tục bị vi phạm → cân nhắc tách Maven module theo context.
