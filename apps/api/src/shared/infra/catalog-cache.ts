import { config } from '../../config.ts'
import { logger } from './logger.ts'
import { createRedisConnection } from './redis.ts'

/** NFR-14: khách thấy dữ liệu cũ tối đa 30 giây. */
const TTL_SECONDS = 30
// Khoá chứa số phiên bản: tăng số là mọi bản đã lưu thành rác, Redis tự dọn khi hết hạn
const VERSION_KEY = 'catalog:v'

export interface CacheEntry {
  /** null: chưa có, hoặc cache đang không dùng được. */
  body: string | null
  save(body: string): Promise<void>
}

export interface CatalogCache {
  open(url: string): Promise<CacheEntry>
  /** Nhân viên vừa đổi sản phẩm, giá hay tồn kho: bỏ mọi bản đã lưu. */
  invalidate(): Promise<void>
  close(): Promise<void>
}

const MISS: CacheEntry = { body: null, save: async () => {} }

/** Cache-aside cho danh mục công khai (ADR-0023). Không có URL hay Redis hỏng thì đọc database. */
export function createCatalogCache(url: string | undefined): CatalogCache {
  let client: ReturnType<typeof createRedisConnection> | undefined
  let degraded = false

  const redis = () => {
    if (client === undefined) {
      client = createRedisConnection(url!, 'request')
      // Lỗi kết nối đã lộ ở lệnh bị từ chối; không ghi log mỗi lần thử nối lại
      client.on('error', () => {})
    }
    return client
  }

  const attempt = async <T>(command: () => Promise<T>, fallback: T): Promise<T> => {
    if (url === undefined) return fallback
    try {
      const result = await command()
      degraded = false
      return result
    } catch (error) {
      if (!degraded) logger.warn({ err: error }, 'catalog cache unavailable')
      degraded = true
      return fallback
    }
  }

  return {
    open: (path) =>
      attempt(async () => {
        // Đọc phiên bản trước khi đọc database: bản tính từ dữ liệu cũ không lọt vào phiên bản mới
        const version = (await redis().get(VERSION_KEY)) ?? '0'
        const key = `catalog:${version}:${path}`
        return {
          body: await redis().get(key),
          save: (body) =>
            attempt(async () => void (await redis().set(key, body, 'EX', TTL_SECONDS)), undefined),
        }
      }, MISS),
    invalidate: () => attempt(async () => void (await redis().incr(VERSION_KEY)), undefined),
    close: async () => {
      client?.disconnect()
      client = undefined
    },
  }
}

export const catalogCache = createCatalogCache(config.CACHE_URL)
