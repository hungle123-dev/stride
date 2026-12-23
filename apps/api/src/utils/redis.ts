import { Redis } from 'ioredis'

/**
 * Kết nối Redis cho BullMQ (ADR-0011). Worker của BullMQ giữ lệnh chặn chờ job; nếu ioredis
 * bỏ cuộc sau vài lần thử như mặc định thì worker ngừng nhận job khi Redis khởi động lại.
 */
export function createRedisConnection(url: string): Redis {
  return new Redis(url, { maxRetriesPerRequest: null })
}
