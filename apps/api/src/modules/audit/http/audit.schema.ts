import { z } from 'zod'
import { pagingShape } from '../../../shared/http/query.schema.ts'
import { AUDIT_TARGETS } from '../models/audit.ts'

export const auditLogListQuerySchema = z.strictObject({
  target: z.enum(AUDIT_TARGETS).optional(),
  /** Một phần tên hoặc email người làm */
  actor: z.string().trim().min(1).max(100).optional(),
  /** Một phần tên hoặc mã của thứ bị đổi */
  q: z.string().trim().min(1).max(100).optional(),
  ...pagingShape,
})

export type AuditLogListQuery = z.output<typeof auditLogListQuerySchema>
