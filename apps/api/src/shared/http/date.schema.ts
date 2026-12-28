import { z } from 'zod'

// Năm quá nhỏ (0000, 0001) qua được định dạng ISO nhưng làm câu SQL lỗi; cửa hàng không có gì trước 2000
const EARLIEST = '2000-01-01'
const notTooOld = (value: string) => value >= EARLIEST

/** Ngày `YYYY-MM-DD` trên query. */
export const day = z.iso.date('Ngày phải có dạng YYYY-MM-DD').refine(notTooOld, 'Ngày quá xa')

/** Thời điểm ISO 8601 kèm múi giờ, đổi sang `Date`. */
export const instant = z.iso
  .datetime({ offset: true, error: 'Thời điểm không hợp lệ' })
  .refine(notTooOld, 'Thời điểm quá xa')
  .transform((value) => new Date(value))
