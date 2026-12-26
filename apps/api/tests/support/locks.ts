import { setTimeout as sleep } from 'node:timers/promises'
import { prisma } from '../../src/shared/infra/prisma.ts'

/** Chờ tới khi có câu truy vấn đang đứng chờ khoá, để test đua không phải đoán bằng `sleep`. */
export async function waitForBlockedQuery(timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const [row] = await prisma.$queryRaw<{ blocked: number }[]>`
      SELECT count(*)::int AS blocked FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`
    if (row !== undefined && row.blocked > 0) return
    await sleep(20)
  }
  throw new Error('không câu truy vấn nào chờ khoá')
}
