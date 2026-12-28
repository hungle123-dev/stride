import type { RequestHandler } from 'express'
import { catalogCache } from '../infra/catalog-cache.ts'
import { catalogCacheRequests } from '../infra/metrics.ts'

/**
 * Trả bản đã lưu của một GET công khai, chưa có thì lưu phản hồi 200. Chỉ gắn cho route mà mọi
 * người thấy giống nhau.
 */
export const cacheCatalog: RequestHandler = async (req, res, next) => {
  const entry = await catalogCache.open(req.originalUrl)
  catalogCacheRequests.inc({ result: entry.body === null ? 'miss' : 'hit' })
  // Ai cũng thấy giống nhau, nhưng trình duyệt phải hỏi lại trước khi dùng (ETag, NFR-14)
  const open = () => res.set('Cache-Control', 'public, no-cache')
  if (entry.body !== null) {
    open()
    res.type('json').send(entry.body)
    return
  }
  const json = res.json.bind(res)
  res.json = (data) => {
    if (res.statusCode === 200) {
      open()
      void entry.save(JSON.stringify(data))
    }
    return json(data)
  }
  next()
}

/** NFR-14: ghi thành công ở trang quản trị thì bỏ cache ngay. Request đọc đi qua như thường. */
export const invalidatesCatalog: RequestHandler = (req, res, next) => {
  if (req.method !== 'GET') {
    res.on('finish', () => {
      if (res.statusCode < 400) void catalogCache.invalidate()
    })
  }
  next()
}
