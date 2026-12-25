import type { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import type { Role } from '../../../shared/models/role.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface UserFilters {
  q?: string | undefined
  role?: Role | undefined
}

const SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  lockedAt: true,
  createdAt: true,
  _count: { select: { orders: true } },
} satisfies Prisma.UserSelect

export type AdminUserRow = Prisma.UserGetPayload<{ select: typeof SELECT }>

function where({ q, role }: UserFilters): Prisma.UserWhereInput {
  const contains = { contains: q ?? '', mode: 'insensitive' as const }
  return {
    ...(role !== undefined && { role }),
    ...(q !== undefined && { OR: [{ email: contains }, { fullName: contains }] }),
  }
}

export async function countUsers(filters: UserFilters, db: Db = prisma): Promise<number> {
  return db.user.count({ where: where(filters) })
}

export async function findUsers(
  filters: UserFilters,
  page: PageWindow,
  db: Db = prisma,
): Promise<AdminUserRow[]> {
  return db.user.findMany({
    where: where(filters),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: SELECT,
    ...page,
  })
}

export async function findAdminUserById(id: string, db: Db): Promise<AdminUserRow | null> {
  return db.user.findUnique({ where: { id }, select: SELECT })
}

export async function updateUserAccess(
  id: string,
  data: { role?: Role; lockedAt?: Date | null },
  db: Db,
): Promise<AdminUserRow> {
  return db.user.update({ where: { id }, data, select: SELECT })
}
