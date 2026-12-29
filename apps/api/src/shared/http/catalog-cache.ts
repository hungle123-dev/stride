import type { Request, RequestHandler, Response } from 'express'
import { catalogCache } from '../infra/catalog-cache.ts'
import { catalogCacheRequests } from '../infra/metrics.ts'

// Khoá đang được đọc từ database: request sau chờ kết quả đó thay vì đọc lần nữa
const reading = new Map<string, Promise<string | undefined>>()

/**
 * Nhận việc đọc database cho `key`; request tới trong lúc đó chờ kết quả. Chỉ bỏ nhận khi bản lưu
 * đã ghi xong: bỏ sớm hơn thì có request không thấy bản lưu mà cũng không thấy ai đang đọc.
 */
function lead(key: string | null, res: Response): (body: string, saved: Promise<void>) => void {
  if (key === null) return () => {}
  let share!: (body?: string) => void
  let saving: Promise<void> | undefined
  reading.set(
    key,
    new Promise((resolve) => {
      share = resolve
    }),
  )
  res.once('close', () => {
    // Không có gì để chia (lỗi, khách bỏ đi): người đang chờ tự đọc
    share()
    void Promise.resolve(saving).then(() => reading.delete(key))
  })
  return (body, saved) => {
    saving = saved
    share(body)
  }
}

/**
 * Trả bản đã lưu của một GET công khai, chưa có thì lưu phản hồi 200. Chỉ gắn cho route mà mọi
 * người thấy giống nhau.
 */
function cacheBy(pathOf: (req: Request) => string): RequestHandler {
  return async (req, res, next) => {
    const entry = await catalogCache.open(pathOf(req))
    let shared = entry.body ?? undefined
    const other = entry.key === null ? undefined : reading.get(entry.key)
    // Chỉ `await` khi có người đang đọc: từ lúc thấy chưa ai đọc tới lúc nhận việc không được hở
    if (shared === undefined && other !== undefined) shared = await other
    catalogCacheRequests.inc({ result: shared === undefined ? 'miss' : 'hit' })
    // Ai cũng thấy giống nhau, nhưng trình duyệt phải hỏi lại trước khi dùng (ETag, NFR-14).
    // Nginx thì được giữ 2 giây: nó chỉ lưu câu trả lời có `X-Accel-Expires`, header này không tới khách
    const open = () => res.set({ 'Cache-Control': 'public, no-cache', 'X-Accel-Expires': '2' })
    if (shared !== undefined) {
      open()
      res.type('json').send(shared)
      return
    }
    const publish = lead(entry.key, res)
    const json = res.json.bind(res)
    res.json = (data) => {
      if (res.statusCode === 200) {
        open()
        const body = JSON.stringify(data)
        publish(body, entry.save(body))
      }
      return json(data)
    }
    next()
  }
}

/** Route có tham số: mỗi bộ tham số một bản. */
export const cacheCatalog = cacheBy((req) => req.originalUrl)

/** Route không nhận tham số: bỏ `?…`, để tham số bịa không lần nào cũng xuống database. */
export const cacheCatalogByPath = cacheBy((req) => req.baseUrl + req.path)

/** NFR-14: ghi thành công ở trang quản trị thì bỏ cache ngay. Request đọc đi qua như thường. */
export const invalidatesCatalog: RequestHandler = (req, res, next) => {
  if (req.method !== 'GET') {
    res.on('finish', () => {
      if (res.statusCode < 400) void catalogCache.invalidate()
    })
  }
  next()
}
