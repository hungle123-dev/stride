/** Trang danh sách sản phẩm (WEB-02). Tham số URL trùng với tham số của `GET /products`. */
export const PRODUCT_LIST_PATH = '/san-pham'

export const GENDER_MENU = [
  { gender: 'MEN', label: 'Nam' },
  { gender: 'WOMEN', label: 'Nữ' },
  { gender: 'KIDS', label: 'Trẻ em' },
] as const

/** URL trang danh sách với bộ lọc cho trước; bỏ qua giá trị rỗng. */
export function productListPath(params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, value)
  }
  const query = search.toString()
  return query === '' ? PRODUCT_LIST_PATH : `${PRODUCT_LIST_PATH}?${query}`
}
