/** Hai vai trò của FR-AUTH-07; trùng với enum `Role` trong prisma/schema.prisma. */
export const ROLES = ['CUSTOMER', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

export function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role)
}
