/** Trang danh sách sản phẩm (WEB-02). Tham số URL trùng với tham số của `GET /products`. */
const PRODUCT_LIST_PATH = '/san-pham'

export const GENDER_MENU = [
  { gender: 'MEN', label: 'Nam' },
  { gender: 'WOMEN', label: 'Nữ' },
  { gender: 'KIDS', label: 'Trẻ em' },
] as const

/** Giới tính có cột trong menu (không có UNISEX). */
export type MenuGender = (typeof GENDER_MENU)[number]['gender']

/** Mục cuối menu chính, không chia theo giới tính; menu rộng và ngăn kéo dùng chung. */
export const EXTRA_MENU: [string, Record<string, string>][] = [
  ['Chạy bộ', { sport: 'chay-bo' }],
  ['Phụ kiện', { category: 'phu-kien' }],
  ['Sale', { onSale: 'true' }],
]

/** URL trang danh sách với bộ lọc cho trước; bỏ qua giá trị rỗng. */
export function productListPath(params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, value)
  }
  const query = search.toString()
  return query === '' ? PRODUCT_LIST_PATH : `${PRODUCT_LIST_PATH}?${query}`
}

/** Trang chi tiết (WEB-03); `mau` chọn sẵn phối màu, đổi phối màu chỉ đổi tham số này. */
export function productDetailPath(slug: string, styleCode?: string): string {
  const path = `${PRODUCT_LIST_PATH}/${encodeURIComponent(slug)}`
  return styleCode === undefined ? path : `${path}?mau=${encodeURIComponent(styleCode)}`
}
