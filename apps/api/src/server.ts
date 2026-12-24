import type { Server } from 'node:http'
import { createApp } from './app.ts'
import { config } from './config.ts'
import { logger } from './utils/logger.ts'
import { startMetricsServer } from './utils/metrics.ts'
import { prisma } from './utils/prisma.ts'
import { onShutdown } from './utils/shutdown.ts'

const server: Server = createApp().listen(config.PORT, () => {
  logger.info({ port: config.PORT }, `API listening on http://localhost:${config.PORT}`)
})

const metricsServer = startMetricsServer(config.METRICS_PORT, config.METRICS_HOST)

onShutdown(async () => {
  // Ngừng nhận kết nối mới; callback chạy khi mọi request đang dở đã xong
  const closed = new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
  server.closeIdleConnections()
  metricsServer.close()
  try {
    await closed
  } finally {
    await prisma.$disconnect()
  }
})
