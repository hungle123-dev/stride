import { createApp } from './app.ts'
import { config } from './config.ts'
import { catalogCache } from './shared/infra/catalog-cache.ts'
import { listen } from './shared/infra/http-server.ts'
import { logger } from './shared/infra/logger.ts'
import { startMetricsServer } from './shared/infra/metrics.ts'
import { prisma } from './shared/infra/prisma.ts'
import { rateCounter } from './shared/infra/rate-counter.ts'
import { onShutdown } from './shared/infra/shutdown.ts'

const server = listen(createApp(), config.PORT, () => {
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
    await rateCounter.close()
    await catalogCache.close()
    await prisma.$disconnect()
  }
})
