import { config } from '../../config.ts'
import { logger } from './logger.ts'
import { createRedisConnection } from './redis.ts'

export interface Window {
  hits: number
  windowStart: Date
}

/**
 * Đếm giới hạn theo cửa sổ cố định (ADR-0021). `now` do nơi gọi truyền vào, như mọi luật tính
 * theo thời gian.
 */
export interface RateCounter {
  hit(key: string, windowMs: number, now: Date): Promise<Window>
  clear(key: string): Promise<void>
  close(): Promise<void>
}

// Một script để đọc, mở cửa sổ mới và tăng là một bước: hai request không đè nhau
const HIT = `
local now, window = tonumber(ARGV[1]), tonumber(ARGV[2])
local start = tonumber(redis.call('HGET', KEYS[1], 'start'))
if not start or now - start >= window then
  start = now
  redis.call('HSET', KEYS[1], 'start', now, 'hits', 0)
  redis.call('PEXPIRE', KEYS[1], window)
end
return { redis.call('HINCRBY', KEYS[1], 'hits', 1), start }
`
const PREFIX = 'rl:'
const MAX_MEMORY_KEYS = 10_000

/** Dự phòng khi Redis hỏng: mỗi tiến trình đếm riêng, giữ nhiều nhất `MAX_MEMORY_KEYS` khoá. */
function createMemoryCounter() {
  const windows = new Map<string, { start: number; hits: number; windowMs: number }>()

  const makeRoom = (now: number) => {
    for (const [key, window] of windows) {
      if (now - window.start >= window.windowMs) windows.delete(key)
    }
    // Vẫn đầy thì bỏ khoá cũ nhất: Map giữ thứ tự thêm vào
    const oldest = windows.keys().next()
    if (windows.size >= MAX_MEMORY_KEYS && !oldest.done) windows.delete(oldest.value)
  }

  return {
    hit(key: string, windowMs: number, now: Date): Window {
      let window = windows.get(key)
      if (window === undefined || now.getTime() - window.start >= windowMs) {
        if (windows.size >= MAX_MEMORY_KEYS) makeRoom(now.getTime())
        window = { start: now.getTime(), hits: 0, windowMs }
        windows.set(key, window)
      }
      window.hits += 1
      return { hits: window.hits, windowStart: new Date(window.start) }
    },
    clear: (key: string) => windows.delete(key),
  }
}

export function createRateCounter(url: string): RateCounter {
  const memory = createMemoryCounter()
  let client: ReturnType<typeof createRedisConnection> | undefined
  let degraded = false

  // Mở kết nối ở lần dùng đầu: import module không kéo theo kết nối mạng
  const redis = () => {
    if (client === undefined) {
      client = createRedisConnection(url, 'request')
      // Lỗi kết nối đã lộ ở lệnh bị từ chối; không ghi log mỗi lần thử nối lại
      client.on('error', () => {})
    }
    return client
  }

  const withFallback = async <T>(command: () => Promise<T>, fallback: () => T): Promise<T> => {
    try {
      const result = await command()
      degraded = false
      return result
    } catch (error) {
      if (!degraded) logger.warn({ err: error }, 'rate counter falls back to memory')
      degraded = true
      return fallback()
    }
  }

  return {
    hit: (key, windowMs, now) =>
      withFallback(
        async () => {
          const reply = await redis().eval(HIT, 1, PREFIX + key, now.getTime(), windowMs)
          // Script trên luôn trả đúng hai số
          const [hits, start] = reply as [number, number]
          return { hits, windowStart: new Date(start) }
        },
        () => memory.hit(key, windowMs, now),
      ),
    clear: async (key) => {
      memory.clear(key)
      await withFallback(
        async () => void (await redis().del(PREFIX + key)),
        () => {},
      )
    },
    close: async () => {
      // disconnect chứ không quit: quit chờ Redis trả lời, lúc Redis hỏng thì tắt không xong
      client?.disconnect()
      client = undefined
    },
  }
}

export const rateCounter = createRateCounter(config.REDIS_URL)
