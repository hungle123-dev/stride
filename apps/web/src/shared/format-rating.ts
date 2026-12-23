const AVERAGE = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** 4.3 → "4,3": dấu phẩy thập phân như cách đọc số ở Việt Nam. */
export function formatAverage(average: number): string {
  return AVERAGE.format(average)
}
