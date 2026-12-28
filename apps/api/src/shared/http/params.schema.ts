import { z } from 'zod'

/**
 * `/:id` của một tài nguyên; `message` gọi đúng tên thứ bị sai. Đổi về chữ thường vì database coi
 * UUID hoa thường như nhau, còn `===` trong code thì không.
 */
export const idParams = (message: string) => z.strictObject({ id: z.uuid(message).toLowerCase() })

/** PATCH phải đổi ít nhất một trường. */
export const nonEmptyPatch = <T extends z.ZodType<object>>(schema: T) =>
  schema.refine((patch) => Object.keys(patch).length > 0, 'Không có gì để sửa')

/** Số phiên bản client đang cầm; lệch với server thì 409 `VERSION_CONFLICT`. */
export const version = z.number('Thiếu phiên bản').int().min(0)

/** PATCH kèm `version`: ngoài nó ra vẫn phải đổi ít nhất một trường. */
export const versionedPatch = <T extends z.ZodType<{ version: number }>>(schema: T) =>
  schema.refine((patch) => Object.keys(patch).length > 1, 'Không có gì để sửa')

/** Một giới hạn cho cả lúc tạo và lúc mở: slug đã tạo được thì trang phải mở được. */
export const MAX_SLUG_LENGTH = 120

export const slug = z
  .string()
  .max(MAX_SLUG_LENGTH, 'Slug quá dài')
  .regex(/^[a-z0-9-]+$/, 'Slug không hợp lệ')

/** `:slug` của sản phẩm: catalog, đánh giá và yêu thích cùng đọc. */
export const slugParamsSchema = z.strictObject({ slug })
