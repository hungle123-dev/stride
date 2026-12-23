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
