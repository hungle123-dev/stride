import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { AuditEntry, AuditTarget } from '../models/audit.ts'

export interface AuditFilters {
  target?: AuditTarget | undefined
  actor?: string | undefined
}

const SELECT = {
  id: true,
  action: true,
  targetId: true,
  targetLabel: true,
  before: true,
  after: true,
  createdAt: true,
  actor: { select: { fullName: true, email: true } },
} satisfies Prisma.AuditLogSelect

export type AuditLogRow = Prisma.AuditLogGetPayload<{ select: typeof SELECT }>

export async function insertAuditLog(
  { before, after, ...entry }: AuditEntry,
  db: Db = prisma,
): Promise<void> {
  await db.auditLog.create({
    data: {
      ...entry,
      ...(before !== undefined && { before: before as Prisma.InputJsonValue }),
      ...(after !== undefined && { after: after as Prisma.InputJsonValue }),
    },
    select: { id: true },
  })
}

async function actorIds(actor: string, db: Db): Promise<string[]> {
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(actor)})) || '%'`
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM users
    WHERE unaccent(lower(full_name)) LIKE ${pattern} OR lower(email) LIKE ${pattern}`
  return rows.map((row) => row.id)
}

async function where({ target, actor }: AuditFilters, db: Db): Promise<Prisma.AuditLogWhereInput> {
  return {
    ...(target !== undefined && { action: { startsWith: `${target}.` } }),
    ...(actor !== undefined && { actorId: { in: await actorIds(actor, db) } }),
  }
}

export async function countAuditLogs(filters: AuditFilters, db: Db = prisma): Promise<number> {
  return db.auditLog.count({ where: await where(filters, db) })
}

export async function findAuditLogs(
  filters: AuditFilters,
  page: PageWindow,
  db: Db = prisma,
): Promise<AuditLogRow[]> {
  return db.auditLog.findMany({
    where: await where(filters, db),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: SELECT,
    ...page,
  })
}
