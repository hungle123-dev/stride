import { useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { AUDIT_TARGETS, AuditTable, useAuditLogs } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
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
      <form
        role="search"
        aria-label="Lọc nhật ký"
        key={params.toString()}
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          // Lọc mới thì về trang 1: không giữ `page`
          const next = new URLSearchParams()
          for (const key of ['actor', 'target']) {
            const value = readText(data, key)
            if (value !== '') next.set(key, value)
          }
          setParams(next)
        }}
      >
        <TextField label="Người làm" type="search" name="actor" defaultValue={filters.actor} />
        <Select label="Loại" name="target" defaultValue={filters.target}>
          <option value="">Tất cả</option>
          {AUDIT_TARGETS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary">
          Lọc
        </Button>
      </form>
      {logs.isPending ? (
        <LoadingMessage />
      ) : logs.isError ? (
        <ErrorMessage what="nhật ký" error={logs.error} />
      ) : logs.data.meta.total === 0 ? (
        <p>Chưa có thao tác nào khớp.</p>
      ) : (
        <>
          <AuditTable logs={logs.data.data} />
          <Pagination params={params} page={filters.page} totalPages={logs.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}
