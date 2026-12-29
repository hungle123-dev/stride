import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { config } from '../../config.ts'
import { createLimiter } from './limiter.ts'
import { logger } from './logger.ts'
import { lazyRequestRedis } from './redis.ts'

// Một chỗ là một phần tử của sorted set, điểm là lúc hết hạn: tiến trình chết giữa chừng thì chỗ
// tự nhả. Giờ lấy của Redis để các máy lệch đồng hồ không đẩy nhau ra
const ACQUIRE = `
local time = redis.call('TIME')
local now = time[1] * 1000 + math.floor(time[2] / 1000)
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[1]) then return 0 end
redis.call('ZADD', KEYS[1], now + tonumber(ARGV[3]), ARGV[2])
redis.call('PEXPIRE', KEYS[1], ARGV[3])
return 1
`
const HOLD_MS = 30_000
const RETRY_MS = 10

const connection = lazyRequestRedis(config.REDIS_URL)

export const closeSharedLimiters = (): void => connection.close()

/** Lấy một chỗ, chờ tới khi có. Trả hàm nhả chỗ; null khi Redis không trả lời. */
async function acquire(key: string, max: number): Promise<(() => Promise<void>) | null> {
  const id = randomUUID()
  try {
    const redis = await connection.get()
    while ((await redis.eval(ACQUIRE, 1, key, max, id, HOLD_MS)) === 0) await sleep(RETRY_MS)
    // Nhả hỏng thì chỗ tự hết hạn
    return async () => void (await redis.zrem(key, id).catch(() => {}))
  } catch (error) {
    logger.warn({ err: error }, 'shared limiter falls back to this process')
    return null
  }
}

/**
 * Như `createLimiter`, nhưng `max` là của mọi bản API cộng lại (NFR-15). Hàng chờ và trần hàng
 * chờ vẫn của riêng từng tiến trình. Redis hỏng thì mỗi bản tự giữ phần `max / số bản`.
 */
export function createSharedLimiter(
  name: string,
  max: number,
  maxWaiting = Infinity,
  instances = config.API_INSTANCES,
) {
  const local = createLimiter(max, maxWaiting)
  const alone = createLimiter(Math.max(1, Math.floor(max / instances)))
  return <T>(work: () => Promise<T>): Promise<T> =>
    local(async () => {
      const release = await acquire(`limit:${name}`, max)
      if (release === null) return alone(work)
      try {
        return await work()
      } finally {
        await release()
      }
    })
}
