/** FR-ADM-13: việc được ghi nhật ký. Phần trước dấu chấm là loại đối tượng, dùng để lọc. */
export const AUDIT_ACTIONS = [
  'product.create',
  'product.update',
  'colorway.create',
  'colorway.update',
  'sku.create',
  'sku.stock',
  'promo.create',
  'promo.update',
  'order.refund',
  'return.transition',
  'review.visibility',
  'user.role',
  'user.lock',
  'category.create',
  'category.update',
  'sport.create',
  'sport.update',
] as const

export type AuditAction = (typeof AUDIT_ACTIONS)[number]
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
