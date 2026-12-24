export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'

/** Còn từ 1 tới số này thì báo "sắp hết" (FR-CAT-07). */
export const LOW_STOCK_MAX = 3

/** Trạng thái kho cho khách; không bao giờ trả số tồn chính xác (FR-CAT-08). */
export function stockStatus(stock: number): StockStatus {
  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock <= LOW_STOCK_MAX) return 'LOW_STOCK'
  return 'IN_STOCK'
}
