import { z } from 'zod'
import { pagingShape } from './query.schema.ts'

// Giống slug đã có trong seed: chữ thường không dấu, số, gạch ngang ở giữa
const slug = z
  .string()
  .trim()
  .min(1, 'Nhập slug')
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang')

const fields = {
  name: z.string().trim().min(1, 'Nhập tên sản phẩm').max(200),
  slug,
  description: z.string().trim().max(5000).nullable(),
  gender: z.enum(['MEN', 'WOMEN', 'KIDS', 'UNISEX']),
  /** Slug của danh mục, như ở API công khai */
  category: slug,
  /** Slug các môn; gửi lên là thay cả danh sách */
  sports: z.array(slug).max(10),
  isActive: z.boolean(),
}

export const createProductSchema = z.strictObject({
  ...fields,
  description: fields.description.optional(),
  sports: fields.sports.default([]),
  isActive: fields.isActive.default(true),
})

export const updateProductSchema = z
  .strictObject(z.object(fields).partial().shape)
  .refine((input) => Object.keys(input).length > 0, 'Không có gì để sửa')

export const productIdParamsSchema = z.strictObject({ id: z.uuid('Mã sản phẩm không hợp lệ') })

export const adminProductListQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  ...pagingShape,
})

export type CreateProductInput = z.output<typeof createProductSchema>
export type UpdateProductInput = z.output<typeof updateProductSchema>
export type AdminProductListQuery = z.output<typeof adminProductListQuerySchema>
