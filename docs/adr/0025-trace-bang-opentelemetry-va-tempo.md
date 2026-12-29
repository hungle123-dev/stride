# ADR-0025: Trace bằng OpenTelemetry, lưu ở Tempo

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-26
- **Story:** INF-44

## Bối cảnh

Một đơn hàng đi qua hai tiến trình: API ghi đơn và sự kiện outbox, worker gửi email sau đó; đơn online còn gọi VNPay. Log và metrics hiện có không nối được các đoạn này với nhau. VPS có 4 GB RAM, còn trống khoảng 2,5 GB.

## Các lựa chọn đã cân nhắc

1. **Tempo:** lưu trên đĩa, ít RAM, xem ngay trong Grafana đang chạy. Tìm kiếm kém linh hoạt hơn Jaeger dùng Elasticsearch.
2. **Jaeger:** giao diện riêng, thêm một nơi để mở; lưu trong bộ nhớ thì mất khi khởi động lại.
3. **Dịch vụ ngoài** (Grafana Cloud, Honeycomb): không tốn RAM, nhưng dữ liệu rời máy và thêm một tài khoản.

## Quyết định

- App gửi trace bằng OpenTelemetry (OTLP/HTTP) tới Tempo một tiến trình, giữ 3 ngày, lấy mẫu 100% vì lượng request nhỏ. Tỉ lệ đổi bằng `OTEL_TRACES_SAMPLE_RATIO` (0–1).
- `src/tracing.ts` nạp bằng `node --import` trước app. Không đặt `OTEL_EXPORTER_OTLP_ENDPOINT` thì không nạp gì.
- Bọc sẵn: HTTP vào ra, `pg` (chỉ khi nằm trong một request hay job), `fetch` (VNPay). Tên span của request là route mẫu, như metrics.
- **Qua hàng đợi:** `traceparent` (W3C) ghi vào `outbox_events.trace_parent` cùng transaction với thay đổi; worker nối tiếp từ đó. Thư viện bọc BullMQ không làm được việc này, vì lúc đẩy job thì request đã xong.
- Span không chứa query string, header hay tham số SQL, cùng quy tắc với log. Dòng log có `trace_id`.

## Hệ quả

- (+) Nhìn một trace là thấy thời gian của từng câu SQL và độ trễ từ lúc đặt tới lúc gửi email.
- (+) Tempo hỏng thì app vẫn chạy, chỉ mất trace.
- (−) Thêm một container (trần 256 MB) và một cột trong outbox.
- (−) Span chưa gửi (tối đa 5 giây) mất khi tiến trình khởi động lại.
- **Xem lại khi:** RAM của Tempo hay API thành chỗ nghẽn, khi đó giảm `OTEL_TRACES_SAMPLE_RATIO`. Biến chuẩn `OTEL_TRACES_SAMPLER` không có tác dụng: app dựng `TracerProvider` bằng code và mọi env đi qua `config`.
