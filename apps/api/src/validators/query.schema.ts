import { z } from 'zod'

/** Số nguyên viết bằng chữ số; không dùng z.coerce vì nó biến "" thành 0. */
export function queryInt(min: number, max: number) {
  return z
    .string()
    .regex(/^\d{1,10}$/, 'Phải là số nguyên')
    .transform(Number)
    .pipe(z.number().int().min(min).max(max))
}

/** Phân trang dùng chung (05-api mục 1): mặc định 24, tối đa 48. */
export const pagingShape = {
  page: queryInt(1, 10_000).default(1),
  limit: queryInt(1, 48).default(24),
}
