// Trùng với enum trong prisma/schema.prisma. Đặt ở models/ để schema, services và
// repositories dùng chung mà không ai phải import Prisma Client.
export const GENDERS = ['MEN', 'WOMEN', 'KIDS', 'UNISEX'] as const
export type Gender = (typeof GENDERS)[number]

export const COLOR_FAMILIES = [
  'BLACK',
  'WHITE',
  'GREY',
  'RED',
  'BLUE',
  'GREEN',
  'YELLOW',
  'ORANGE',
  'PINK',
  'PURPLE',
  'BROWN',
  'MULTI',
] as const
export type ColorFamily = (typeof COLOR_FAMILIES)[number]

/** BR-26: bán chạy tính trên đơn đã giao trong chừng này ngày. */
export const BESTSELLER_DAYS = 30

/** FR-CAT-05: `featured` là mặc định. Giá so theo giá bán (BR-02). */
export const PRODUCT_SORTS = [
  'featured',
  'newest',
  'price_asc',
  'price_desc',
  'bestselling',
] as const
export type ProductSort = (typeof PRODUCT_SORTS)[number]

/**
 * Bộ lọc danh sách sản phẩm (FR-CAT-03). Khác loại kết hợp bằng VÀ, nhiều giá trị
 * trong một loại bằng HOẶC; mảng rỗng nghĩa là không lọc theo loại đó.
 */
export interface ProductFilters {
  group?: 'product' | undefined
  gender?: Gender[] | undefined
  category?: string[] | undefined
  sport?: string[] | undefined
  color?: ColorFamily[] | undefined
  /** FR-CAT-04: chỉ phối màu có ít nhất một SKU đúng size này còn hàng. */
  size?: string[] | undefined
  minPrice?: number | undefined
  maxPrice?: number | undefined
  onSale?: boolean | undefined
  /** FR-CAT-06: câu khách gõ, đã bỏ khoảng trắng thừa; `parseSearch` hiểu nghĩa. */
  q?: string | undefined
}
