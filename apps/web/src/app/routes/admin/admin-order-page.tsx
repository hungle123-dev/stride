import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Card } from '@/components/display/card.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { OrderPhoto } from '@/components/display/order-photo.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { BackLink } from '@/components/navigation/back-link.tsx'
import {
  adminPaymentLabel,
  OrderActions,
  RefundList,
  TrackingCode,
  useAdminOrder,
  type AdminOrderDetail,
} from '@/features/admin/index.ts'
import { OrderTotals } from '@/features/cart/index.ts'
import {
  OrderStatusBadge,
  PAYMENT_METHOD_LABELS,
  SHIPPING_LABELS,
  StatusHistory,
  type OrderDetail,
} from '@/features/orders/index.ts'
import { isNotFound } from '@/lib/api-client.ts'
import { formatAddress } from '@/utils/format-address.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'

/** `/admin/don-hang/{code}` (WEB-16): chi tiết đơn của mọi khách, kèm nút chuyển trạng thái. */
export function AdminOrderPage() {
  const { code = '' } = useParams()
  const order = useAdminOrder(code)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  // Tải lại nền lỗi thì giữ trang đang có; riêng mất hẳn (404) thì đổi
  if (isNotFound(order.error))
    return (
      <EmptyState icon="box" title="Không tìm thấy đơn hàng">
        <ButtonLink to="/admin/don-hang">Về danh sách đơn</ButtonLink>
      </EmptyState>
    )
  if (order.isLoadingError) return <ErrorMessage what="đơn hàng" error={order.error} />
  const { data } = order
  return (
    <section className="space-y-6">
      <title>{`Đơn ${data.code} | Quản trị Stride`}</title>
      <div className="space-y-2">
        <BackLink to="/admin/don-hang" label="Danh sách đơn" />
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-2xl sm:text-3xl font-semibold break-words">{data.code}</h1>
          <OrderStatusBadge status={data.status} />
          <p className="text-sm text-neutral-500">Đặt lúc {formatDateTime(data.createdAt)}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Ở màn hẹp thao tác nằm trên, nhân viên không phải cuộn qua cả đơn */}
        <div className="min-w-0 space-y-4 lg:col-start-2">
          <Panel title="Thao tác">
            <OrderActions order={data} />
          </Panel>
          <Payment order={data} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          <Items order={data} />
          <Panel title="Khách hàng">
            <Customer order={data} account={data.customer} />
          </Panel>
          <Panel title="Lịch sử">
            <StatusHistory history={data.history} />
          </Panel>
        </div>
      </div>
    </section>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card aria-label={title} className="text-sm">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </Card>
  )
}

function Payment({ order }: { order: AdminOrderDetail }) {
  return (
    <Panel title="Thanh toán">
      <p>
        <span className="text-neutral-500">Phương thức: </span>
        {PAYMENT_METHOD_LABELS[order.paymentMethod]}
      </p>
      <p>
        <span className="text-neutral-500">Vận chuyển: </span>
        {SHIPPING_LABELS[order.shippingMethod]}
      </p>
      <TrackingCode order={order} />
      <p>
        <span className="text-neutral-500">Trạng thái: </span>
        <span className={`font-medium ${order.needsRefund ? 'text-accent' : ''}`}>
          {adminPaymentLabel(order)}
        </span>
      </p>
      {order.suspectedCharge && (
        <p role="status" className="font-medium text-danger">
          VNPay đã trừ tiền nhưng đang nghi ngờ giao dịch. Kiểm tra trên cổng VNPay trước khi huỷ
          đơn.
        </p>
      )}
      {order.returnRefunded > 0 && (
        <p>
          <span className="text-neutral-500">Đã hoàn do trả hàng: </span>
          <span className="font-medium">{formatVnd(order.returnRefunded)}</span>
        </p>
      )}
      <RefundList order={order} />
    </Panel>
  )
}

function Items({ order }: { order: OrderDetail }) {
  return (
    <Panel title="Sản phẩm">
      <DataTable
        mobileRows
        columns={[
          { label: 'Sản phẩm' },
          { label: 'Mã', wideOnly: true },
          { label: 'SL' },
          { label: 'Đơn giá', wideOnly: true },
          { label: 'Thành tiền' },
        ]}
      >
        {order.items.map((item) => (
          <tr key={item.skuId}>
            <td data-layout="full" data-title="Sản phẩm">
              <div className="flex gap-2 items-center">
                <OrderPhoto url={item.imageUrl} className="size-11 rounded shrink-0" />
                <span className="font-medium">{item.productName}</span>
              </div>
              <span className="block text-xs text-neutral-500">
                {item.colorwayName} · {sizeLabel(item.size, 'Size ')}
              </span>
            </td>
            <td className="hidden sm:table-cell">{item.styleCode}</td>
            <td data-title="SL">{item.quantity}</td>
            <td className="hidden sm:table-cell">{formatVnd(item.unitPrice)}</td>
            <td data-title="Thành tiền" className="font-medium">
              {formatVnd(item.lineTotal)}
            </td>
          </tr>
        ))}
      </DataTable>
      <div className="mt-4 px-4">
        <OrderTotals
          subtotal={order.subtotal}
          discount={order.discount}
          shippingFee={order.shippingFee}
          total={order.total}
          promoCode={order.promoCode}
        />
      </div>
    </Panel>
  )
}

const LABEL = 'mb-1 text-xs text-neutral-500'

function Customer({
  order,
  account,
}: {
  order: OrderDetail
  account: { fullName: string; email: string }
}) {
  const address = order.shippingAddress
  return (
    <dl className="grid gap-6 sm:grid-cols-2">
      <div>
        <dt className={LABEL}>Tài khoản</dt>
        <dd>
          {account.fullName}
          <span className="block text-neutral-500">{account.email}</span>
        </dd>
      </div>
      <div>
        <dt className={LABEL}>Giao tới</dt>
        <dd>
          {address.recipientName} · {address.phone}
          <span className="block text-neutral-500">{formatAddress(address)}</span>
        </dd>
      </div>
      {order.note && (
        <div className="sm:col-span-2">
          <dt className={LABEL}>Ghi chú của khách</dt>
          <dd className="wrap-anywhere">{order.note}</dd>
        </div>
      )}
    </dl>
  )
}
