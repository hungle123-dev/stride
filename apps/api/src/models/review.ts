/** Phần của một đánh giá ảnh hưởng tới điểm của sản phẩm. */
export interface RatedReview {
  rating: number
  isHidden: boolean
}

export interface RatingChange {
  count: number
  sum: number
}

/**
 * Lượng cần cộng vào `rating_count`, `rating_sum` của sản phẩm khi một đánh giá đổi từ `before`
 * thành `after` (null: chưa có hay đã xoá). Chỉ đánh giá đang hiện được tính (BR-21), nên ẩn một
 * đánh giá 4 sao là (-1, -4), sửa 4 sao thành 2 sao khi đang hiện là (0, -2).
 */
export function ratingChange(before: RatedReview | null, after: RatedReview | null): RatingChange {
  const was = before !== null && !before.isHidden ? before.rating : null
  const is = after !== null && !after.isHidden ? after.rating : null
  return {
    count: (is === null ? 0 : 1) - (was === null ? 0 : 1),
    sum: (is ?? 0) - (was ?? 0),
  }
}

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

/**
 * Tên hiện dưới đánh giá (FR-REV-04): họ và chữ cái đầu của tên, "Nguyễn Văn An" → "Nguyễn A.".
 * Không bao giờ dùng email. Tên một chữ thì giữ nguyên.
 */
export function shortName(fullName: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '')
  const first = words[0]
  const last = words.at(-1)
  if (first === undefined || last === undefined) return 'Khách'
  if (words.length === 1) return first
  return `${first} ${last.charAt(0).toLocaleUpperCase('vi')}.`
}

export interface StarCount {
  stars: number
  count: number
}

/** Đủ năm mức, 5 sao trước (FR-REV-02): mức chưa có đánh giá nào là 0, để web vẽ thanh. */
export function starCounts(rows: { rating: number; count: number }[]): StarCount[] {
  return [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: rows.find((row) => row.rating === stars)?.count ?? 0,
  }))
}
