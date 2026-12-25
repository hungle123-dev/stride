import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ROLE_LABELS, useAdminUsers, UsersTable } from '@/features/admin/index.ts'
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
      <FilterBar
        key={params.toString()}
        label="Lọc tài khoản"
        search={{ name: 'q', placeholder: 'Tên hoặc email', defaultValue: filters.q }}
        onApply={setParams}
      >
        <InlineSelect label="Vai trò" name="role" defaultValue={filters.role}>
          <option value="">Mọi vai trò</option>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </InlineSelect>
      </FilterBar>
      <NoticeText notice={notice} />
      {users.isPending ? (
        <LoadingMessage />
      ) : users.isError ? (
        <ErrorMessage what="tài khoản" error={users.error} />
      ) : users.data.meta.total === 0 ? (
        <EmptyState icon="user" title="Không có tài khoản nào khớp" />
      ) : (
        <>
          <UsersTable users={users.data.data} onNotice={setNotice} />
          <Pagination params={params} page={filters.page} totalPages={users.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}
