import { isDeepStrictEqual } from 'node:util'

/** FR-ADM-13: việc được ghi nhật ký. Phần trước dấu chấm là loại đối tượng, dùng để lọc. */
const AUDIT_ACTIONS = [
  'product.create',
  'product.update',
  'colorway.create',
  'colorway.update',
  'sku.create',
  'sku.stock',
  'sku.update',
  'promo.create',
  'promo.update',
  'order.refund',
  'order.payment_review',
  'order.tracking',
  'order.write_off',
  'return.transition',
  'review.visibility',
  'user.role',
  'user.lock',
  'user.two_factor',
  'category.create',
  'category.update',
  'sport.create',
  'sport.update',
  'drop.create',
  'drop.update',
  'drop.delete',
  'report.export',
] as const

type AuditAction = (typeof AUDIT_ACTIONS)[number]
export type AuditTarget = AuditAction extends `${infer Target}.${string}` ? Target : never

export const AUDIT_TARGETS = [
  ...new Set(AUDIT_ACTIONS.map((action) => action.slice(0, action.indexOf('.')) as AuditTarget)),
]

export interface AuditEntry {
  actorId: string
  action: AuditAction
  targetId: string
  /** Tên đọc được lúc ghi (tên sản phẩm, mã đơn…), để xem nhật ký không phải tra lại */
  targetLabel: string
  before?: object
  after?: object
}

/** Giá trị cũ của đúng những trường lần sửa này đụng tới. */
export function pickChanged(current: object, changes: object): object {
  const before = current as Record<string, unknown>
  return Object.fromEntries(Object.keys(changes).map((key) => [key, before[key]]))
}

/** Lưu lại đúng giá trị đang có thì không phải thay đổi: không ghi nhật ký (FR-ADM-13). */
export function changesNothing({ before, after }: { before?: object; after?: object }): boolean {
  if (before === undefined || after === undefined) return false
  const old = before as Record<string, unknown>
  return Object.entries(after).every(
    ([key, value]) => key in old && isDeepStrictEqual(old[key], value),
  )
}
