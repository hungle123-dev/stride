import { context, propagation, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { W3CTraceContextPropagator } from '@opentelemetry/core'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { registerInstrumentations } from '@opentelemetry/instrumentation'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { resourceFromAttributes } from '@opentelemetry/resources'
import {
  BatchSpanProcessor,
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
  TracerProvider,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace'
import { withoutQueries } from './trace.ts'

// Query string có email, chữ ký VNPay, từ khoá tìm kiếm: bỏ trước khi span rời tiến trình, như log
const dropQueries: SpanProcessor = {
  onStart: () => {},
  onEnd: (span) => {
    withoutQueries(span.attributes)
  },
  forceFlush: () => Promise.resolve(),
  shutdown: () => Promise.resolve(),
}

export function startTracing(endpoint: string, serviceName: string, ratio: number): void {
  const exporter = new OTLPTraceExporter({ url: `${endpoint}/v1/traces` })
  context.setGlobalContextManager(new AsyncLocalStorageContextManager())
  propagation.setGlobalPropagator(new W3CTraceContextPropagator())
  trace.setGlobalTracerProvider(
    new TracerProvider({
      resource: resourceFromAttributes({ 'service.name': serviceName }),
      // Worker nối trace của API thì theo quyết định đã có, không tung xúc xắc lần nữa
      sampler: new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(ratio) }),
      spanProcessors: [dropQueries, new BatchSpanProcessor({ exporter })],
    }),
  )
  registerInstrumentations({
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: ({ url }) => url === '/healthz' || url === '/metrics',
      }),
      // Câu SQL không nằm trong request hay job nào (relay hỏi mỗi giây) thì bỏ
      new PgInstrumentation({ requireParentSpan: true, ignoreConnectSpans: true }),
      new UndiciInstrumentation(),
    ],
  })
}
