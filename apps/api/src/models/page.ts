/** Một trang kết quả (05-api mục 1). */
export interface Page<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export function toPage<T>(
  data: T[],
  { page, limit }: { page: number; limit: number },
  total: number,
): Page<T> {
  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}
