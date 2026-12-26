import { randomUUID } from 'node:crypto'
import { context, propagation, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import { W3CTraceContextPropagator } from '@opentelemetry/core'
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { sendEmailJob } from '../../../src/modules/notification/jobs/notification.job.ts'
import type { NotificationEvent } from '../../../src/modules/notification/models/notification-event.ts'
import { relayOutbox } from '../../../src/modules/notification/services/outbox.service.ts'
import { withoutQueries } from '../../../src/shared/infra/trace.ts'
import { insertOutboxEvent } from '../../../src/shared/repositories/outbox.repository.ts'
import { resetDatabase } from '../../support/database.ts'

const spans = new InMemorySpanExporter()
const processor = new SimpleSpanProcessor({ exporter: spans })
const provider = new TracerProvider({ spanProcessors: [processor] })
context.setGlobalContextManager(new AsyncLocalStorageContextManager())
propagation.setGlobalPropagator(new W3CTraceContextPropagator())
trace.setGlobalTracerProvider(provider)

beforeEach(resetDatabase)
afterAll(() => provider.shutdown())

describe('tracing', () => {
  it('NFR-13: the worker continues the trace of the request that wrote the event', async () => {
    await trace.getTracer('test').startActiveSpan('request', async (span) => {
      await insertOutboxEvent({ type: 'EMAIL_LINK_REQUESTED', payload: { tokenId: randomUUID() } })
      span.end()
    })
    let published: NotificationEvent[] = []
    await relayOutbox(new Date(), async (events) => {
      published = [...events]
    })

    await sendEmailJob(published[0]!)

    const [written, sent] = ['request', 'email EMAIL_LINK_REQUESTED'].map((name) =>
      spans.getFinishedSpans().findLast((span) => span.name === name),
    )
    expect(sent!.spanContext().traceId).toBe(written!.spanContext().traceId)
  })

  it('NFR-13: keeps query strings out of spans', () => {
    const attributes = { 'http.target': '/p?email=a@b.vn', 'url.query': 'vnp_SecureHash=1' }

    withoutQueries(attributes)

    expect(attributes).toEqual({ 'http.target': '/p' })
  })
})
