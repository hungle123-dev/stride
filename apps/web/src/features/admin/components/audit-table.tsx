import { DataTable } from '@/components/display/data-table.tsx'
import type { AuditLog } from '@/features/admin/api/admin-audit-api.ts'
import { useTaxonomy } from '@/features/admin/api/use-taxonomy.ts'
import { AUDIT_ACTION_LABELS, describeChange } from '@/features/admin/utils/audit-labels.ts'
import { formatDateTime } from '@/utils/format-date.ts'

/** Ai làm gì lúc nào (FR-ADM-13); chỉ đọc. */
export function AuditTable({ logs }: { logs: AuditLog[] }) {
  const categories = useTaxonomy('categories').data ?? []
  const sports = useTaxonomy('sports').data ?? []
  const names = Object.fromEntries([...categories, ...sports].map((x) => [x.slug, x.name]))
  return (
    <DataTable
      mobileRows
      columns={[{ label: 'Lúc' }, { label: 'Người làm' }, { label: 'Việc' }, { label: 'Thay đổi' }]}
    >
      {logs.map((log) => (
        <tr key={log.id}>
          <td data-layout="full" data-title="Lúc" className="text-neutral-500">
            {formatDateTime(log.createdAt)}
          </td>
          <td data-layout="full" data-title="Người làm">
            {log.actor.fullName}
            <span className="block text-xs text-neutral-500">{log.actor.email}</span>
          </td>
          <td data-layout="full" data-title="Việc">
            {AUDIT_ACTION_LABELS[log.action] ?? log.action}
            <span className="block font-medium">{log.targetLabel}</span>
          </td>
          <td data-layout="full" data-title="Thay đổi" className="max-w-md break-words">
            {describeChange(log, names).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
