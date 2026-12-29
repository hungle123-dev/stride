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
} satisfies Prisma.UserSelect

type UserRow = Prisma.UserGetPayload<{ select: typeof SELECT }>

export type AdminUserRow = UserRow & { orderCount: number }

/**
 * Đếm đơn riêng cho đúng các khách đang hiện. `_count` của Prisma gom đơn của **mọi** khách rồi
 * mới cắt trang.
 */
async function withOrderCounts(rows: UserRow[], db: Db): Promise<AdminUserRow[]> {
  const counts = await db.order.groupBy({
    by: ['userId'],
    where: { userId: { in: rows.map((row) => row.id) } },
    _count: true,
  })
  const byUser = new Map(counts.map(({ userId, _count }) => [userId, _count]))
  return rows.map((row) => ({ ...row, orderCount: byUser.get(row.id) ?? 0 }))
}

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
  const rows = await db.user.findMany({
    where: await where(filters, db),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: SELECT,
    ...page,
  })
  return withOrderCounts(rows, db)
}

export async function findAdminUserById(id: string, db: Db): Promise<AdminUserRow | null> {
  const row = await db.user.findUnique({ where: { id }, select: SELECT })
  return row === null ? null : (await withOrderCounts([row], db))[0]!
}

export async function updateUserAccess(
  id: string,
  data: { role?: Role; lockedAt?: Date | null },
  db: Db,
): Promise<AdminUserRow> {
  const row = await db.user.update({ where: { id }, data, select: SELECT })
  return (await withOrderCounts([row], db))[0]!
}

/** Khoá tới hết transaction, để các lần bớt quản trị chạy lần lượt. */
export async function lockAdminChanges(db: Db): Promise<void> {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-accounts'))`
}

export async function countOtherActiveAdmins(id: string, db: Db): Promise<number> {
  return db.user.count({ where: { role: 'ADMIN', lockedAt: null, id: { not: id } } })
}
