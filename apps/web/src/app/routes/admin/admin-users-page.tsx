import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ROLE_LABELS, useAdminUsers, UsersTable } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
import { readPage } from '@/utils/url-params.ts'

/** `/admin/khach-hang?q&role&page` (FR-ADM-14): mọi tài khoản, mới đăng ký trước. */
export function AdminUsersPage() {
  const [params, setParams] = useSearchParams()
  const filters = {
    q: params.get('q')?.trim() ?? '',
    role: params.get('role') ?? '',
    page: readPage(params),
  }
  const users = useAdminUsers(filters)
  const [notice, setNotice] = useState<Notice>(null)

  return (
    <section className="space-y-6">
      <title>Khách hàng | Quản trị Stride</title>
      <PageHeading
        title="Khách hàng"
        subtitle={users.data && `${users.data.meta.total} tài khoản`}
      />
      <UserFilterForm key={params.toString()} filters={filters} onApply={setParams} />
      <NoticeText notice={notice} />
      {users.isPending ? (
        <LoadingMessage />
      ) : users.isError ? (
        <ErrorMessage what="tài khoản" error={users.error} />
      ) : users.data.meta.total === 0 ? (
        <p>Không có tài khoản nào khớp.</p>
      ) : (
        <>
          <UsersTable users={users.data.data} onNotice={setNotice} />
          <Pagination params={params} page={filters.page} totalPages={users.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}

function UserFilterForm({
  filters,
  onApply,
}: {
  filters: { q: string; role: string }
  onApply: (params: URLSearchParams) => void
}) {
  return (
    <form
      role="search"
      aria-label="Lọc tài khoản"
      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        // Lọc mới thì về trang 1: không giữ `page`
        const next = new URLSearchParams()
        for (const key of ['q', 'role']) {
          const value = readText(data, key)
          if (value !== '') next.set(key, value)
        }
        onApply(next)
      }}
    >
      <TextField label="Tên hoặc email" type="search" name="q" defaultValue={filters.q} />
      <Select label="Vai trò" name="role" defaultValue={filters.role}>
        <option value="">Tất cả</option>
        {Object.entries(ROLE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  )
}
