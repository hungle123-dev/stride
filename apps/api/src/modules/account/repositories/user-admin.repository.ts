import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import type { Role } from '../../../shared/models/role.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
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

/** Một phần email hay tên, không phân biệt dấu; `%` và `_` là chữ thường. */
async function matchingIds(q: string, db: Db): Promise<string[]> {
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(q)})) || '%'`
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM users
    WHERE unaccent(lower(full_name)) LIKE ${pattern} OR lower(email) LIKE ${pattern}`
  return rows.map((row) => row.id)
}

async function where({ q, role }: UserFilters, db: Db): Promise<Prisma.UserWhereInput> {
  return {
    ...(role !== undefined && { role }),
    ...(q !== undefined && { id: { in: await matchingIds(q, db) } }),
  }
}

export async function countUsers(filters: UserFilters, db: Db = prisma): Promise<number> {
  return db.user.count({ where: await where(filters, db) })
}

export async function findUsers(
  filters: UserFilters,
  page: PageWindow,
  db: Db = prisma,
): Promise<AdminUserRow[]> {
  return db.user.findMany({
    where: await where(filters, db),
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
