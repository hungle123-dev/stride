import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { ROLES } from '../../../shared/models/role.ts'

export const adminUserListQuerySchema = z.strictObject({
  /** Một phần tên hoặc email */
  q: z.string().trim().min(1).max(100).optional(),
  role: z.enum(ROLES).optional(),
  ...pagingShape,
})

export type AdminUserListQuery = z.output<typeof adminUserListQuerySchema>

export const userIdParamsSchema = z.strictObject({ id: z.uuid('Mã tài khoản không hợp lệ') })

export const adminUserPatchSchema = z
  .strictObject({ role: z.enum(ROLES), isLocked: z.boolean() })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Không có gì để đổi')

export type AdminUserPatch = z.output<typeof adminUserPatchSchema>
