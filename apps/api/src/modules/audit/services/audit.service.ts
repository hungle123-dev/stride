import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { AuditLogListQuery } from '../http/audit.schema.ts'
import { changesNothing, type AuditEntry } from '../models/audit.ts'
import {
  countAuditLogs,
  findAuditLogs,
  insertAuditLog,
  type AuditLogRow,
} from '../repositories/audit.repository.ts'

/** Ghi trong transaction của thay đổi: thay đổi rollback thì dòng nhật ký cũng mất. */
export async function recordAudit(entry: AuditEntry, tx: Db): Promise<void> {
  if (changesNothing(entry)) return
  await insertAuditLog(entry, tx)
}

export async function listAuditLogs({
  page,
  limit,
  ...filters
}: AuditLogListQuery): Promise<Page<AuditLogRow>> {
  const [total, rows] = await Promise.all([
    countAuditLogs(filters),
    findAuditLogs(filters, pageWindow({ page, limit })),
  ])
  return toPage(rows, { page, limit }, total)
}
