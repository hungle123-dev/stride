import { useParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { useNow } from '../../shared/use-now.ts'
import { CancelOrder } from './cancel-order.tsx'
import { OrderDetailView } from './order-detail-view.tsx'
import { paymentStateLabel } from './payment-labels.ts'
import { useOrder } from './use-orders.ts'

/** Chi tiết một đơn (WEB-11): `/tai-khoan/don-hang/{code}`. */
export function OrderDetailPage() {
  const { code = '' } = useParams()
  const order = useOrder(code)
  const now = useNow(30_000)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isError) {
    // Đơn của người khác cũng là 404 (FR-ORD-09)
    if (isNotFound(order.error)) return <NotFoundPage />
    return <ErrorMessage what="đơn hàng" error={order.error} />
  }
  return (
    <div className="mx-auto max-w-3xl">
      <OrderDetailView
        order={order.data}
        title={`Đơn ${order.data.code} | Stride`}
        back={{ to: '/tai-khoan/don-hang', label: 'Đơn của tôi' }}
        paymentNote={paymentStateLabel(order.data, now) ?? undefined}
        // BR-08: khách chỉ huỷ được đơn còn chờ xác nhận
        footer={order.data.status === 'PENDING' && <CancelOrder code={order.data.code} />}
      />
    </div>
  )
}
