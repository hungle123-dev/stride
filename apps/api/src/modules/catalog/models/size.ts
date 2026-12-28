/** Size quần áo, nhỏ tới lớn. */
export const APPAREL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const

const APPAREL_ORDER: Record<string, number> = { XS: 10, S: 20, M: 30, L: 40, XL: 50, XXL: 60 }

/** Size hợp lệ: ONE_SIZE (phụ kiện), size quần áo, hoặc số giày 10–59 có thể lẻ ,5. */
export const SIZE_PATTERN = /^(?:ONE_SIZE|XS|S|M|L|XL|XXL|[1-5]\d(?:\.5)?)$/

/** Size để người đọc: "size 42", phụ kiện là "Một cỡ". */
export const sizeText = (size: string): string => (size === 'ONE_SIZE' ? 'Một cỡ' : `size ${size}`)

/**
 * Thứ tự sắp xếp size: "40" < "40.5"; "S" < "M"; ONE_SIZE = 0. Seed và trang quản trị dùng chung,
 * để size thêm sau đứng đúng chỗ giữa các size có sẵn.
 */
export function sizeOrder(size: string): number {
  if (size === 'ONE_SIZE') return 0
  const apparel = APPAREL_ORDER[size]
  if (apparel !== undefined) return apparel
  return Math.round(Number(size) * 10)
}
