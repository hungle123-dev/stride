import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface WindowState {
  hits: number
  windowStart: Date
}

/**
 * Tăng bộ đếm của `key` và trả trạng thái sau khi tăng, trong một câu lệnh: hai request
 * đồng thời không đọc cùng một giá trị cũ. Cửa sổ đã hết thì bắt đầu lại từ 1.
 */
export async function incrementHits(
  key: string,
  windowMs: number,
  now: Date,
  db: Db = prisma,
): Promise<WindowState> {
  const windowFloor = new Date(now.getTime() - windowMs)
  const rows = await db.$queryRaw<WindowState[]>`
    INSERT INTO rate_limits (key, window_start, hits) VALUES (${key}, ${now}, 1)
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN rate_limits.window_start > ${windowFloor} THEN rate_limits.hits + 1 ELSE 1 END,
      window_start = CASE WHEN rate_limits.window_start > ${windowFloor}
        THEN rate_limits.window_start ELSE ${now} END
    RETURNING hits, window_start AS "windowStart"
  `
  const [state] = rows
  if (state === undefined) throw new Error('rate_limits upsert returned no row')
  return state
}

export async function deleteHits(key: string, db: Db = prisma): Promise<void> {
  await db.rateLimit.deleteMany({ where: { key } })
}

export async function deleteRateLimitsStartedBefore(
  before: Date,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.rateLimit.deleteMany({ where: { windowStart: { lt: before } } })
  return count
}
