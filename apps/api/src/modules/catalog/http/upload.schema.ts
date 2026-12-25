import { z } from 'zod'

const MAX_BYTES = 2 * 1024 * 1024

export const imageUploadSchema = z.strictObject({
  contentType: z.enum(['image/webp', 'image/jpeg', 'image/png'], 'Chọn ảnh webp, jpg hoặc png'),
  size: z.int().min(1).max(MAX_BYTES, 'Ảnh tối đa 2 MB'),
})

export type ImageUploadInput = z.output<typeof imageUploadSchema>
