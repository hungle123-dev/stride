# ADR-0001: Modular monolith với Spring Modulith

- Trạng thái: Accepted · Ngày: 2026-12-09 · Liên quan: NFR-02, NFR-03, NFR-13

## Bối cảnh
- Một người phát triển; khoảng 10 bounded context.
- Checkout cần tính nguyên tử qua nhiều context (đơn, tồn kho, voucher) — NFR-03.
- Tải đỉnh khoảng 1.000 rps đọc, 30 đơn/giây: một instance cỡ vừa (scale ngang 2–3 bản) là đủ.
- Mục tiêu portfolio: thể hiện ranh giới module rõ ràng và có lộ trình tách service.

## Tiêu chí
Độ phức tạp vận hành · nhất quán dữ liệu · ranh giới module được ép tự động · khả năng tách sau này.

## Các phương án
| Phương án | Ưu | Nhược |
|---|---|---|
| Monolith phân tầng truyền thống | Đơn giản nhất | Ranh giới mờ dần, dễ thành "big ball of mud" |
| **Modular monolith + Spring Modulith** | Một deployable, transaction cục bộ; ranh giới được `verify()` kiểm; có outbox (event publication registry) sẵn; tự sinh tài liệu module | Các module dùng chung DB, chung tiến trình |
| Microservices ngay từ đầu | Scale và deploy độc lập | Saga, mạng, observability phân tán: quá nặng cho một người, chưa có tải đòi hỏi |

## Quyết định
Một artifact Spring Boot. Mỗi bounded context là một package gốc `com.stride.<context>` đánh dấu `@ApplicationModule`. Chỉ package `api` (`@NamedInterface("api")`) được lộ ra. `ApplicationModules.verify()` chạy trong test.

## Hệ quả
- (+) Đơn giản để chạy, debug, deploy; nhất quán mạnh trong checkout.
- (+) Ranh giới module là luật được kiểm, không chỉ là quy ước.
- (−) Không scale riêng từng module; một lỗi rò bộ nhớ ảnh hưởng toàn bộ.
- (−) Chung DB: phải tự giữ luật "không JOIN chéo schema".

## Xem lại khi
Một module cần nhịp deploy riêng, hoặc cần scale riêng (ví dụ payment cần cô lập PCI), hoặc có > 1 team → M8 tách `payment`.
