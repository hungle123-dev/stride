import type { Server } from 'node:http'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { logger } from './utils/logger.ts'
import { startMetricsServer } from './utils/metrics.ts'
import { prisma } from './utils/prisma.ts'

// docs/08-operations.md mục 6: đợi request đang chạy tối đa 10 giây rồi mới thoát.
const SHUTDOWN_TIMEOUT_MS = 10_000

const server: Server = createApp().listen(config.PORT, () => {
  logger.info({ port: config.PORT }, `API listening on http://localhost:${config.PORT}`)
})

const metricsServer = startMetricsServer(config.METRICS_PORT, config.METRICS_HOST)

let shuttingDown = false

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, 'shutting down')

  const forceExit = setTimeout(() => {
    logger.error('graceful shutdown timed out, forcing exit')
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  forceExit.unref()

  // Ngừng nhận kết nối mới; callback chạy khi mọi request đang dở đã xong.
  server.close(async (error) => {
    if (error) logger.error({ err: error }, 'server close failed')
    await prisma.$disconnect()
    clearTimeout(forceExit)
    process.exit(error ? 1 : 0)
  })
  server.closeIdleConnections()
  metricsServer.close()
}

process.on('SIGTERM', (signal) => void shutdown(signal))
process.on('SIGINT', (signal) => void shutdown(signal))
