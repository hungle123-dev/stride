/** Tham số nhiều giá trị của trang danh sách, trùng với `GET /products` (docs/05-api.md). */
export const MULTI_KEYS = ['gender', 'category', 'sport', 'size', 'color'] as const
export type MultiKey = (typeof MULTI_KEYS)[number]

const FILTER_KEYS = [...MULTI_KEYS, 'minPrice', 'maxPrice', 'onSale', 'q'] as const
const LIST_KEYS = [...FILTER_KEYS, 'sort', 'page'] as const

/** Giá trị đang chọn của một bộ lọc; chấp nhận cả "A,B" lẫn lặp tham số. */
export function selectedValues(params: URLSearchParams, key: MultiKey): string[] {
  return params
    .getAll(key)
    .flatMap((value) => value.split(','))
    .filter((value) => value !== '')
}

/** Bật hoặc tắt một giá trị; đổi bộ lọc thì quay về trang 1. */
export function toggleValue(
  params: URLSearchParams,
  key: MultiKey,
  value: string,
): URLSearchParams {
  const current = selectedValues(params, key)
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
  return withParam(params, key, next.join(','))
}

/** Đặt (hoặc xoá nếu rỗng) một tham số và bỏ `page`, vì kết quả đã khác. */
export function withParam(params: URLSearchParams, key: string, value: string): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(key)
  if (value !== '') next.set(key, value)
  if (key !== 'page') next.delete('page')
  return next
}

/** Chuỗi query gửi API: chỉ tham số API biết, để tham số lạ trên URL không gây 400. */
export function apiQuery(params: URLSearchParams, keys: readonly string[] = LIST_KEYS): string {
  const query = new URLSearchParams()
  for (const key of keys) {
    for (const value of params.getAll(key)) if (value !== '') query.append(key, value)
  }
  return query.toString()
}

export const facetQuery = (params: URLSearchParams) => apiQuery(params, FILTER_KEYS)

export const hasFilters = (params: URLSearchParams) => facetQuery(params) !== ''
