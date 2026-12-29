import { Link, useSearchParams } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { LinkTabs } from '@/components/navigation/link-tabs.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ReturnActions, useAdminReturns, type AdminReturn } from '@/features/admin/index.ts'
import { ReturnStatusBadge } from '@/features/orders/index.ts'
import { usePageNotice } from '@/hooks/use-page-notice.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { readPage } from '@/utils/url-params.ts'

const STATUS_TABS = [
  ['', 'Tất cả'],
  ['REQUESTED', 'Chờ duyệt'],
  ['APPROVED', 'Đã chấp nhận'],
  ['RECEIVED', 'Đã nhận hàng'],
  ['REFUNDED', 'Đã hoàn tiền'],
  ['REJECTED', 'Từ chối'],
] as const

/** `/admin/doi-tra?status&page` (RET-02, FR-RET-02): yêu cầu cũ nhất trước. */
export function AdminReturnsPage() {
  const [params] = useSearchParams()
  const filters = { status: params.get('status') ?? '', page: readPage(params) }
  const returns = useAdminReturns(filters)
  const [notice, setNotice] = usePageNotice()

  return (
    <section className="space-y-6">
      <title>Trả hàng, hoàn tiền | Quản trị Stride</title>
      <PageHeading
        title="Trả hàng, hoàn tiền"
        subtitle="Hoàn tiền bằng tay (chuyển khoản hoặc cổng) rồi mới bấm “Đã hoàn tiền”."
      />
      <LinkTabs
        label="Lọc theo trạng thái"
        tabs={STATUS_TABS.map(([status, label]) => ({
          label,
          to: `/admin/doi-tra${status && `?status=${status}`}`,
          current: status === filters.status,
        }))}
      />
      <NoticeText notice={notice} />
      {returns.isPending ? (
        <LoadingMessage />
      ) : returns.isLoadingError ? (
        <ErrorMessage what="yêu cầu trả hàng" error={returns.error} />
      ) : returns.data.meta.total === 0 ? (
        <EmptyState icon="return" title="Không có yêu cầu nào" />
      ) : (
        <>
          <DataTable
            mobileRows
            columns={[
              { label: 'Đơn' },
              { label: 'Khách' },
              { label: 'Món trả' },
              { label: 'Tiền hoàn' },
              { label: 'Trạng thái' },
              { label: 'Thao tác', srOnly: true },
            ]}
          >
            {returns.data.data.map((request) => (
              <ReturnRow key={request.id} request={request} onNotice={setNotice} />
            ))}
          </DataTable>
          <Pagination
            params={params}
            page={filters.page}
            totalPages={returns.data.meta.totalPages}
          />
        </>
      )}
    </section>
  )
}

function ReturnRow({
  request,
  onNotice,
}: {
  request: AdminReturn
  onNotice: (notice: Notice) => void
}) {
  return (
    <tr>
      <td data-layout="primary" data-title="Đơn">
        <Link to={`/admin/don-hang/${request.orderCode}`} className="font-medium whitespace-nowrap">
          {request.orderCode}
        </Link>
        <span className="block text-xs text-neutral-500">{formatDateTime(request.createdAt)}</span>
      </td>
      <td data-layout="full" data-title="Khách">
        {request.customer.fullName}
        <span className="block text-xs text-neutral-500">{request.customer.email}</span>
      </td>
      <td data-layout="full" data-title="Món trả" className="max-w-md wrap-anywhere">
        {request.items.map((item) => (
          <p key={item.skuId}>
            {item.quantity} × {item.name}
          </p>
        ))}
        <p className="text-neutral-500">Lý do: {request.reason}</p>
        {request.note && <p className="text-neutral-500">Ghi chú: {request.note}</p>}
      </td>
      <td data-layout="full" data-title="Tiền hoàn" className="whitespace-nowrap">
        {formatVnd(request.refundAmount)}
        {request.bankAccount && (
          <p className="text-xs text-neutral-500">
            {request.bankAccount.bank} · {request.bankAccount.number}
            <br />
            {request.bankAccount.holder}
          </p>
        )}
      </td>
      <td data-layout="full" data-title="Trạng thái">
        <ReturnStatusBadge status={request.status} />
      </td>
      <td data-layout="full" className="text-right">
        <ReturnActions request={request} onNotice={onNotice} />
      </td>
    </tr>
  )
}
