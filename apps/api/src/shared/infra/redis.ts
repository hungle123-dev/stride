import { Redis } from 'ioredis'

/**
 * Kết nối Redis cho BullMQ (ADR-0011).
 * - `consumer` (Worker của BullMQ) giữ lệnh chặn chờ job: phải chờ lại vô hạn
 *   (`maxRetriesPerRequest: null`), nếu không worker ngừng nhận job khi Redis khởi động lại.
 * - `producer` (đẩy job) báo lỗi ngay khi mất kết nối, thay vì xếp lệnh chờ: relay đang giữ
 *   transaction PostgreSQL, nên phải rollback sớm để sự kiện nằm lại cho lần sau.
 * - `request` (đếm giới hạn, cache trong API) chỉ chờ rất ngắn: khách đang đợi, quá hạn thì
 *   làm cách dự phòng.
 */
export function createRedisConnection(
  url: string,
  role: 'consumer' | 'producer' | 'request',
): Redis {
  if (role === 'producer') return new Redis(url, { enableOfflineQueue: false })
  if (role === 'request') return new Redis(url, { commandTimeout: 200, maxRetriesPerRequest: 1 })
  return new Redis(url, { maxRetriesPerRequest: null })
}
