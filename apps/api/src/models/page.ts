/** Một trang kết quả (05-api mục 1). */
export interface Page<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

/** Cửa sổ `{ skip, take }` của trang `page` (bắt đầu từ 1); repository nhận đúng dạng này. */
export function pageWindow({ page, limit }: { page: number; limit: number }): PageWindow {
  return { skip: (page - 1) * limit, take: limit }
}

export interface PageWindow {
  skip: number
  take: number
}

export function toPage<T>(
  data: T[],
  { page, limit }: { page: number; limit: number },
  total: number,
): Page<T> {
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}
