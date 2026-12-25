/** Vai trò của FR-AUTH-07; trùng với enum `Role` trong prisma/schema.prisma. */
export const ROLES = ['CUSTOMER', 'WAREHOUSE', 'SALES', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

export function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role)
}

/**
 * FR-ADM-12: quyền → vai trò được làm. Bảng duy nhất; API kiểm theo đây và gửi danh sách quyền
 * cho web, nên web không chép lại. Khách không có quyền nào.
 */
const PERMISSIONS = {
  'order:manage': ['WAREHOUSE', 'ADMIN'],
  'return:manage': ['WAREHOUSE', 'ADMIN'],
  'stock:view': ['WAREHOUSE', 'SALES', 'ADMIN'],
  'stock:edit': ['WAREHOUSE', 'ADMIN'],
  'catalog:manage': ['SALES', 'ADMIN'],
  'promo:manage': ['SALES', 'ADMIN'],
  'review:moderate': ['SALES', 'ADMIN'],
  'refund:record': ['ADMIN'],
  'report:view': ['ADMIN'],
  'audit:view': ['ADMIN'],
  'user:manage': ['ADMIN'],
} satisfies Record<string, readonly Role[]>

export type Permission = keyof typeof PERMISSIONS

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role)
}

export function permissionsOf(role: Role): Permission[] {
  return (Object.keys(PERMISSIONS) as Permission[]).filter((permission) => can(role, permission))
}
