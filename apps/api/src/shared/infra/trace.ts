import {
  context,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
  type Attributes,
} from '@opentelemetry/api'

// Phần tracing mà code của app dùng. Chưa bật (src/tracing.ts) thì mọi hàm ở đây không làm gì.

/** `traceparent` của việc đang chạy, để ghi kèm sự kiện outbox; null khi không trace. */
export function currentTraceParent(): string | null {
  const carrier: Record<string, string> = {}
  propagation.inject(context.active(), carrier)
  return carrier['traceparent'] ?? null
}

/** Đặt tên span của request theo route mẫu, như metrics: `POST /api/v1/orders`. */
export function nameRequestSpan(method: string, route: string): void {
  const span = trace.getActiveSpan()
  span?.updateName(`${method} ${route}`)
  span?.setAttribute('http.route', route)
}

/** Id của trace đang chạy, ghi vào log để từ một dòng log tìm ra trace. */
export function activeTraceId(): string | undefined {
  return trace.getActiveSpan()?.spanContext().traceId
}

/** Chạy `work` như đoạn tiếp của trace đã ghi ra `traceParent`, có thể ở tiến trình khác. */
export function continueTrace<T>(
  traceParent: string | null | undefined,
  name: string,
  work: () => Promise<T>,
): Promise<T> {
  const parent = traceParent
    ? propagation.extract(ROOT_CONTEXT, { traceparent: traceParent })
    : ROOT_CONTEXT
  const options = { kind: SpanKind.CONSUMER }
  return trace.getTracer('stride').startActiveSpan(name, options, parent, async (span) => {
    try {
      return await work()
    } catch (error) {
      span.recordException(error as Error)
      span.setStatus({ code: SpanStatusCode.ERROR })
      throw error
    } finally {
      span.end()
    }
  })
}

const URL_ATTRIBUTES = ['http.url', 'http.target', 'url.full']

/** Cắt query string khỏi các thuộc tính URL của một span. */
export function withoutQueries(attributes: Attributes): void {
  for (const key of URL_ATTRIBUTES) {
    const value = attributes[key]
    if (typeof value === 'string') attributes[key] = value.split('?')[0]
  }
  delete attributes['url.query']
}
