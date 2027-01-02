import { createServer, type Server } from 'node:http'
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from 'prom-client'
import { logger } from './logger.ts'

// NFR-13: mỗi tiến trình (API, worker) có registry riêng, phơi ra ở cổng metrics của nó.
const registry = new Registry()
collectDefaultMetrics({ register: registry })

/** Nhãn route của request không khớp route nào (404), để URL lạ không đẻ thêm chuỗi thời gian. */
export const UNMATCHED_ROUTE = 'unmatched'

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Thời gian phản hồi theo route mẫu',
  labelNames: ['method', 'route', 'status'] as const,
  // NFR-01 đặt p95 dưới 300 ms, nên chia dày quanh khoảng đó
  buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2.5, 5],
  registers: [registry],
})

export const ordersPlaced = new Counter({
  name: 'orders_placed_total',
  help: 'Số đơn tạo mới; gửi lại cùng Idempotency-Key không tính',
  labelNames: ['payment_method'] as const,
  registers: [registry],
})

export const catalogCacheRequests = new Counter({
  name: 'catalog_cache_requests_total',
  help: 'Request danh mục công khai, theo trúng hay trượt cache',
  labelNames: ['result'] as const,
  registers: [registry],
})

export const gatewayCalls = new Counter({
  name: 'payment_gateway_calls_total',
  help: 'Lần tra cứu cổng thanh toán: ok, error (không gọi được), misconfigured, skipped (ngắt mạch)',
  labelNames: ['result'] as const,
  registers: [registry],
})
// Có sẵn số 0: chuỗi chỉ xuất hiện ở lần lỗi đầu thì `increase` bỏ sót đúng lần đó
for (const result of ['ok', 'error', 'misconfigured', 'skipped']) gatewayCalls.inc({ result }, 0)

export const paymentMismatches = new Gauge({
  name: 'payment_mismatches',
  help: 'Số dòng lệch ở ngày đối soát gần nhất (FR-PAY-08)',
  registers: [registry],
})

export const problemResponses = new Counter({
  name: 'app_errors_total',
  help: 'Số phản hồi lỗi theo mã lỗi của docs/05-api.md mục 3',
  labelNames: ['code'] as const,
  registers: [registry],
})

// Đếm từng lần bỏ: số job đang nằm ở tập lỗi không tăng khi job cũ hết hạn đúng lúc job mới lỗi
export const emailsDeadLettered = new Counter({
  name: 'emails_dead_lettered_total',
  help: 'Số email hết lượt gửi, nằm lại ở hàng lỗi (FR-NTF-03)',
  registers: [registry],
})

const taskSucceeded = new Gauge({
  name: 'task_last_success_timestamp_seconds',
  help: 'Lúc việc lặp lại của worker chạy xong lần cuối (lúc khởi động nếu chưa lần nào)',
  labelNames: ['task'] as const,
  registers: [registry],
})

const taskInterval = new Gauge({
  name: 'task_interval_seconds',
  help: 'Nhịp chạy của việc lặp lại',
  labelNames: ['task'] as const,
  registers: [registry],
})

/**
 * Ghi số đo cho một việc lặp lại, trả hàm gọi mỗi lần chạy xong. Đặt giá trị ngay lúc đăng ký:
 * việc hỏng từ lần đầu vẫn có chuỗi số để cảnh báo.
 */
export function trackTask(task: string, intervalMs: number): () => void {
  const succeeded = () => taskSucceeded.set({ task }, Date.now() / 1_000)
  taskInterval.set({ task }, intervalMs / 1_000)
  succeeded()
  return succeeded
}

export interface WorkerMetricsSources {
  /** Số job của hàng đợi email theo trạng thái BullMQ (waiting, active, delayed, failed). */
  queueJobs: () => Promise<Record<string, number>>
  /** Tuổi của sự kiện outbox chưa chuyển cũ nhất, giây; 0 khi không còn sự kiện nào. */
  outboxLagSeconds: () => Promise<number>
  /** Chỉ có ở nơi có sao lưu (production); `undefined` khi chưa có bản nào. */
  offsiteBackupAgeSeconds?: (() => Promise<number>) | undefined
  backupAgeSeconds?: (() => Promise<number | undefined>) | undefined
  /** Phần còn trống (0–1) của ổ đĩa chứa bản sao lưu, cũng là ổ của database. */
  diskFreeRatio?: (() => Promise<number>) | undefined
}

/**
 * Gauge của worker đọc số liệu lúc Prometheus hỏi, không chạy vòng lặp riêng. `registers: []`
 * rồi đăng ký tay, vì mặc định prom-client gắn vào registry toàn cục chứ không phải `registry`.
 */
export function registerWorkerMetrics(sources: WorkerMetricsSources): void {
  registry.registerMetric(
    new Gauge({
      name: 'queue_jobs',
      help: 'Số job trong hàng đợi theo trạng thái',
      labelNames: ['queue', 'state'] as const,
      registers: [],
      async collect() {
        // Redis hỏng thì bỏ trống chỉ số thay vì làm hỏng cả lần scrape, và giữ số cũ dễ gây hiểu lầm
        this.reset()
        const counts = await sources.queueJobs().catch(warnAndSkip('queue_jobs'))
        for (const [state, count] of Object.entries(counts ?? {})) {
          this.set({ queue: 'notifications', state }, count)
        }
      },
    }),
  )
  registry.registerMetric(
    new Gauge({
      name: 'outbox_lag_seconds',
      help: 'Tuổi của sự kiện outbox chưa chuyển cũ nhất',
      registers: [],
      async collect() {
        this.reset()
        const lag = await sources.outboxLagSeconds().catch(warnAndSkip('outbox_lag_seconds'))
        if (lag !== undefined) this.set(lag)
      },
    }),
  )
  if (sources.backupAgeSeconds !== undefined) {
    registerReading(
      'backup_age_seconds',
      'Tuổi của bản sao lưu database mới nhất',
      sources.backupAgeSeconds,
    )
  }
  if (sources.offsiteBackupAgeSeconds !== undefined) {
    registerReading(
      'backup_offsite_age_seconds',
      'Tuổi của bản sao lưu mới nhất đã ở ngoài máy',
      sources.offsiteBackupAgeSeconds,
    )
  }
  if (sources.diskFreeRatio !== undefined) {
    registerReading('disk_free_ratio', 'Phần ổ đĩa còn trống', sources.diskFreeRatio)
  }
}

function registerReading(
  name: string,
  help: string,
  read: () => Promise<number | undefined>,
): void {
  registry.registerMetric(
    new Gauge({
      name,
      help,
      registers: [],
      async collect() {
        // Gauge không nhãn mặc định là 0, đọc ra thành số thật: phải xoá hẳn khi không biết
        this.remove()
        const value = await read().catch(warnAndSkip(name))
        if (value !== undefined) this.set(value)
      },
    }),
  )
}

function warnAndSkip(metric: string) {
  return (error: unknown): undefined => {
    logger.warn({ err: error, metric }, 'metric collection failed')
    return undefined
  }
}

/**
 * Máy chủ HTTP riêng chỉ trả `/metrics` (NFR-13): không đi qua cổng công khai, không qua
 * middleware hay rate limit của API. Cổng 0 thì hệ điều hành chọn, để test dùng.
 */
export function startMetricsServer(port: number, host: string): Server {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url !== '/metrics') {
      res.writeHead(404).end()
      return
    }
    registry.metrics().then(
      (body) => res.writeHead(200, { 'Content-Type': registry.contentType }).end(body),
      (error: unknown) => {
        logger.error({ err: error }, 'metrics render failed')
        res.writeHead(500).end()
      },
    )
  })
  return server.listen(port, host, () => {
    logger.info({ port, host }, `metrics on http://${host}:${port}/metrics`)
  })
}
