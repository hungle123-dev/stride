import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'

const name = z.string().trim().min(1, 'Nhập tên').max(100)
const position = z.int().min(0).max(1000)
const parentId = z.uuid('Danh mục cha không hợp lệ').nullable()
const isActive = z.boolean()

export const createSportSchema = z.strictObject({ name, position: position.default(0) })
export const createCategorySchema = createSportSchema.extend({ parentId: parentId.default(null) })

const notEmpty = (patch: object) => Object.keys(patch).length > 0

export const updateSportSchema = z
  .strictObject({ name, position, isActive })
  .partial()
  .refine(notEmpty, 'Không có gì để đổi')
export const updateCategorySchema = z
  .strictObject({ name, position, isActive, parentId })
  .partial()
  .refine(notEmpty, 'Không có gì để đổi')

export const taxonomyIdParamsSchema = idParams('Mã không hợp lệ')

export type CreateSportInput = z.output<typeof createSportSchema>
export type CreateCategoryInput = z.output<typeof createCategorySchema>
export type UpdateSportInput = z.output<typeof updateSportSchema>
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>
