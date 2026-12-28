import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { AUDIT_TARGETS, AuditTable, useAuditLogs } from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

/** `/admin/nhat-ky?target&actor&page` (FR-ADM-13): thao tác mới nhất trước. */
export function AdminAuditPage() {
  const [params, setParams] = useSearchParams()
  const filters = {
    target: params.get('target') ?? '',
    actor: params.get('actor')?.trim() ?? '',
    page: readPage(params),
  }
  const logs = useAuditLogs(filters)

  return (
    <section className="space-y-6">
      <title>Nhật ký | Quản trị Stride</title>
      <PageHeading title="Nhật ký" subtitle="Ai đã đổi gì. Không sửa, không xoá được." />
      <FilterBar
        label="Lọc nhật ký"
        search={{ name: 'actor', placeholder: 'Người làm', defaultValue: filters.actor }}
        onApply={setParams}
      >
        <InlineSelect label="Loại" name="target" defaultValue={filters.target}>
          <option value="">Mọi loại</option>
          {AUDIT_TARGETS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </InlineSelect>
      </FilterBar>
      {logs.isPending ? (
        <LoadingMessage />
      ) : logs.isLoadingError ? (
        <ErrorMessage what="nhật ký" error={logs.error} />
      ) : logs.data.meta.total === 0 ? (
        <EmptyState
          icon="clock"
          title={
            filters.actor || filters.target ? 'Không có thao tác nào khớp' : 'Chưa có thao tác nào'
          }
        />
      ) : (
        <>
          <AuditTable logs={logs.data.data} />
          <Pagination params={params} page={filters.page} totalPages={logs.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}
