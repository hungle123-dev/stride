import { vi } from 'vitest'
import { REGIONS_PATH } from '@/features/account/api/regions-api.ts'
import { REGIONS } from './fake-regions.ts'

type Handler = unknown | ((url: URL) => unknown)

/**
 * Giả lập API theo đường dẫn (không gồm query); handler trả Response để giả lập lỗi. Mỗi lần gọi tạo Response mới,
 * vì body của một Response chỉ đọc được một lần.
 */
export function fakeApi(routes: Record<string, Handler>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input), 'http://localhost')
    const path = url.pathname.replace(/^\/api\/v1/, '')
    if (path === REGIONS_PATH && !(path in routes)) return Response.json(REGIONS)
    if (!(path in routes)) {
      return new Response(
        JSON.stringify({ code: 'NOT_FOUND', title: 'Không tìm thấy', status: 404 }),
        {
          status: 404,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      )
    }
    const handler = routes[path]
    const body = typeof handler === 'function' ? (handler as (url: URL) => unknown)(url) : handler
    return body instanceof Response ? body : Response.json(body)
  })
}

export const CATEGORY_TREE = [
  {
    id: 'c1',
    name: 'Giày',
    slug: 'giay',
    children: [
      { id: 'c2', name: 'Chạy bộ', slug: 'giay-chay-bo', children: [] },
      { id: 'c3', name: 'Bóng rổ', slug: 'giay-bong-ro', children: [] },
    ],
  },
  { id: 'c4', name: 'Quần áo', slug: 'quan-ao', children: [] },
]

export const SPORTS = [
  { id: 's1', name: 'Chạy bộ', slug: 'chay-bo' },
  { id: 's2', name: 'Yoga', slug: 'yoga' },
]
