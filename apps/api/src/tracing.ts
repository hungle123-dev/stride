// Nạp bằng `node --import` trước app, để thư viện được bọc ngay lúc import (ADR-0025). Không đặt
// OTEL_EXPORTER_OTLP_ENDPOINT thì không làm gì.
import { register } from 'node:module'
import { config } from './config.ts'

const endpoint = config.OTEL_EXPORTER_OTLP_ENDPOINT
if (endpoint !== undefined) {
  // App là ESM: thiếu hook này thì `import pg` không được bọc
  register('@opentelemetry/instrumentation/hook.mjs', import.meta.url)
  const { startTracing } = await import('./shared/infra/trace-setup.ts')
  startTracing(endpoint, config.OTEL_SERVICE_NAME, config.OTEL_TRACES_SAMPLE_RATIO)
}
