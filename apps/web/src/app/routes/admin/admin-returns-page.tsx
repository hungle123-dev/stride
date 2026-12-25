import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ReturnActions, useAdminReturns, type AdminReturn } from '@/features/admin/index.ts'
import { ReturnStatusBadge } from '@/features/orders/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { readPage } from '@/utils/url-params.ts'

/** `/admin/doi-tra?status&page` (RET-02, FR-RET-02): yêu cầu cũ nhất trước. */
export function AdminReturnsPage() {
  const [params, setParams] = useSearchParams()
  const filters = { status: params.get('status') ?? '', page: readPage(params) }
  const returns = useAdminReturns(filters)
  const [notice, setNotice] = useState<Notice>(null)

  return (
    <section className="space-y-6">
      <title>Đổi trả | Quản trị Stride</title>
      <PageHeading
        title="Đổi trả"
        subtitle="Hoàn tiền bằng tay (chuyển khoản hoặc cổng) rồi mới bấm “Đã hoàn tiền”."
      />
      <StatusFilter
        status={filters.status}
        onChange={(status) => setParams(status === '' ? {} : { status })}
      />
      <NoticeText notice={notice} />
      {returns.isPending ? (
        <LoadingMessage />
      ) : returns.isError ? (
        <ErrorMessage what="đổi trả" error={returns.error} />
      ) : returns.data.meta.total === 0 ? (
        <p>Không có yêu cầu nào.</p>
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

function StatusFilter({
  status,
  onChange,
}: {
  status: string
  onChange: (status: string) => void
}) {
  return (
    <div className="max-w-56">
      <Select label="Trạng thái" value={status} onChange={(event) => onChange(event.target.value)}>
        <option value="">Tất cả</option>
        <option value="REQUESTED">Chờ duyệt</option>
        <option value="APPROVED">Đã chấp nhận</option>
        <option value="RECEIVED">Đã nhận hàng</option>
        <option value="REFUNDED">Đã hoàn tiền</option>
        <option value="REJECTED">Từ chối</option>
      </Select>
    </div>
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
      <td data-layout="full" data-title="Đơn">
        <Link to={`/admin/don-hang/${request.orderCode}`} className="font-medium">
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
      </td>
      <td data-layout="full" data-title="Trạng thái">
        <ReturnStatusBadge status={request.status} />
      </td>
      <td data-layout="actions" className="text-right">
        <ReturnActions request={request} onNotice={onNotice} />
      </td>
    </tr>
  )
}
