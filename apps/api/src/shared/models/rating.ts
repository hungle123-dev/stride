/** Điểm trên thẻ và trang chi tiết; null khi chưa có đánh giá đang hiện nào. */
export interface ProductRating {
  /** Làm tròn một chữ số thập phân (FR-REV-02). */
  average: number
  count: number
}

export function productRating(sum: number, count: number): ProductRating | null {
  if (count === 0) return null
  return { average: Math.round((sum * 10) / count) / 10, count }
}
