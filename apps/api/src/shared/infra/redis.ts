import { Redis } from 'ioredis'

/**
 * Kết nối Redis cho BullMQ (ADR-0011).
 * - `consumer` (Worker của BullMQ) giữ lệnh chặn chờ job: phải chờ lại vô hạn
 *   (`maxRetriesPerRequest: null`), nếu không worker ngừng nhận job khi Redis khởi động lại.
 * - `producer` (đẩy job) báo lỗi ngay khi mất kết nối, thay vì xếp lệnh chờ: relay đang giữ
 *   transaction PostgreSQL, nên phải rollback sớm để sự kiện nằm lại cho lần sau.
 * - `request` (đếm giới hạn, cache trong API) chỉ chờ rất ngắn: khách đang đợi, quá hạn thì
 *   làm cách dự phòng. Mất kết nối thì lỗi ngay, không xếp lệnh chờ.
 */
export function createRedisConnection(
  url: string,
  role: 'consumer' | 'producer' | 'request',
): Redis {
  if (role === 'producer') return new Redis(url, { enableOfflineQueue: false })
  if (role === 'request')
    return new Redis(url, {
      commandTimeout: REQUEST_TIMEOUT_MS,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    })
  return new Redis(url, { maxRetriesPerRequest: null })
}

const REQUEST_TIMEOUT_MS = 200

/**
 * Kết nối loại `request`, mở ở lần dùng đầu để import module không kéo theo kết nối mạng. Không
 * có hàng chờ nên lệnh đầu tiên phải đợi nối xong; sau đó Redis hỏng thì lệnh lỗi ngay.
 */
export function lazyRequestRedis(url: string) {
  let connection: { client: Redis; settled: Promise<unknown> } | undefined
  return {
    async get(): Promise<Redis> {
      if (connection === undefined) {
        const client = createRedisConnection(url, 'request')
        const settled = new Promise((resolve) => {
          client.once('ready', resolve)
          client.once('error', resolve)
          setTimeout(resolve, REQUEST_TIMEOUT_MS).unref()
        })
        // Lỗi kết nối đã lộ ở lệnh bị từ chối; không ghi log mỗi lần thử nối lại
        client.on('error', () => {})
        connection = { client, settled }
      }
      const { client, settled } = connection
      await settled
      return client
    },
    // disconnect chứ không quit: quit chờ Redis trả lời, lúc Redis hỏng thì tắt không xong
    close(): void {
      connection?.client.disconnect()
      connection = undefined
    },
  }
}
