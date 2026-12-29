import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import type { Role } from '../../../shared/models/role.ts'
import { findUserFilter } from '../../../shared/repositories/text-search.repository.ts'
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
  emailVerifiedAt: true,
  createdAt: true,
  _count: { select: { orders: true } },
} satisfies Prisma.UserSelect

export type AdminUserRow = Prisma.UserGetPayload<{ select: typeof SELECT }>

async function where({ q, role }: UserFilters, db: Db): Promise<Prisma.UserWhereInput> {
  return {
    ...(role !== undefined && { role }),
    ...(q !== undefined && (await findUserFilter(q, db))),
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

/** Khoá tới hết transaction, để các lần bớt quản trị chạy lần lượt. */
export async function lockAdminChanges(db: Db): Promise<void> {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-accounts'))`
}

export async function countOtherActiveAdmins(id: string, db: Db): Promise<number> {
  return db.user.count({ where: { role: 'ADMIN', lockedAt: null, id: { not: id } } })
}
