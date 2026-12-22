/** Đặt (hoặc xoá nếu rỗng) một tham số và bỏ `page`, vì kết quả đã khác. */
export function withParam(params: URLSearchParams, key: string, value: string): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(key)
  if (value !== '') next.set(key, value)
  if (key !== 'page') next.delete('page')
  return next
}
