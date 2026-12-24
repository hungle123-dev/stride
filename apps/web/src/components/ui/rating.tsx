import { formatAverage } from '@/utils/format-rating.ts'

/** Điểm của sản phẩm (FR-REV-03): mắt thấy "★ 4,3 (12)", trình đọc màn hình nghe trọn câu. */
export function RatingSummary({ average, count }: { average: number; count: number }) {
  const text = formatAverage(average)
  return (
    <span>
      <span aria-hidden="true">
        ★ {text} ({count})
      </span>
      <span className="sr-only">
        {text} trên 5 sao, {count} đánh giá
      </span>
    </span>
  )
}

/** Số sao của một đánh giá: "★★★★☆", đọc là "4 trên 5 sao". */
export function Stars({ value }: { value: number }) {
  return (
    <span>
      <span aria-hidden="true">{'★'.repeat(value) + '☆'.repeat(5 - value)}</span>
      <span className="sr-only">{value} trên 5 sao</span>
    </span>
  )
}
