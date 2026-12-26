import { logger } from './logger.ts'

// docs/08-operations.md mục 6: phải ngắn hơn stop_grace_period (30 giây) của compose.prod.yaml,
// để tiến trình tự thoát có log thay vì bị Docker giết
const SHUTDOWN_TIMEOUT_MS = 25_000

/**
 * Tắt êm khi nhận SIGTERM hoặc SIGINT, dùng chung cho API và worker: chạy `close` đúng một lần;
 * lỗi hoặc quá hạn thì thoát với mã 1.
 */
export function onShutdown(close: () => Promise<void>): void {
  let shuttingDown = false
  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return
    shuttingDown = true
    logger.info({ signal }, 'shutting down')
    const forceExit = setTimeout(() => {
      logger.error('graceful shutdown timed out, forcing exit')
      process.exit(1)
    }, SHUTDOWN_TIMEOUT_MS)
    forceExit.unref()
    try {
      await close()
    } catch (error) {
      logger.error({ err: error }, 'shutdown failed')
      process.exit(1)
    }
    process.exit(0)
  }
  process.on('SIGTERM', (signal) => void shutdown(signal))
  process.on('SIGINT', (signal) => void shutdown(signal))
}
