import { Redis } from 'ioredis'

/**
 * Kết nối Redis cho BullMQ (ADR-0011).
 * - `consumer` (Worker của BullMQ) giữ lệnh chặn chờ job: phải chờ lại vô hạn
 *   (`maxRetriesPerRequest: null`), nếu không worker ngừng nhận job khi Redis khởi động lại.
 * - `producer` (đẩy job) báo lỗi ngay khi mất kết nối, thay vì xếp lệnh chờ: relay đang giữ
 *   transaction PostgreSQL, nên phải rollback sớm để sự kiện nằm lại cho lần sau.
 */
export function createRedisConnection(url: string, role: 'consumer' | 'producer'): Redis {
  if (role === 'producer') return new Redis(url, { enableOfflineQueue: false })
  return new Redis(url, { maxRetriesPerRequest: null })
}
