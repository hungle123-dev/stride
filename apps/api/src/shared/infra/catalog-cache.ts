import { config } from '../../config.ts'
import { logger } from './logger.ts'
import { lazyRequestRedis } from './redis.ts'

/** NFR-14: khách thấy dữ liệu cũ tối đa 30 giây. */
const TTL_SECONDS = 30
// Khoá chứa số phiên bản: tăng số là mọi bản đã lưu thành rác, Redis tự dọn khi hết hạn
const VERSION_KEY = 'catalog:v'

interface CacheEntry {
  /** Khoá đã kèm số phiên bản; null: cache đang không dùng được. */
  key: string | null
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

const MISS: CacheEntry = { key: null, body: null, save: async () => {} }

/** Cache-aside cho danh mục công khai (ADR-0023). Không có URL hay Redis hỏng thì đọc database. */
export function createCatalogCache(url: string | undefined): CatalogCache {
  // Không có URL thì `attempt` trả dự phòng trước khi đụng tới kết nối
  const connection = lazyRequestRedis(url ?? '')
  let degraded = false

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
        const redis = await connection.get()
        const version = (await redis.get(VERSION_KEY)) ?? '0'
        const key = `catalog:${version}:${path}`
        return {
          key,
          body: await redis.get(key),
          save: (body) =>
            attempt(async () => void (await redis.set(key, body, 'EX', TTL_SECONDS)), undefined),
        }
      }, MISS),
    invalidate: () =>
      attempt(async () => void (await (await connection.get()).incr(VERSION_KEY)), undefined),
    close: async () => connection.close(),
  }
}

export const catalogCache = createCatalogCache(config.CACHE_URL)
