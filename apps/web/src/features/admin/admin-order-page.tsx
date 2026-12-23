import { useParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { OrderDetailView } from '../orders/index.ts'
import { adminPaymentLabel } from './admin-payment.ts'
import { OrderActions } from './order-actions.tsx'
import { useAdminOrder } from './use-admin-orders.ts'

/** `/admin/don-hang/{code}` (WEB-16): chi tiết đơn của mọi khách, kèm nút chuyển trạng thái. */
export function AdminOrderPage() {
  const { code = '' } = useParams()
  const order = useAdminOrder(code)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isError) {
    if (isNotFound(order.error)) return <NotFoundPage />
    return <ErrorMessage what="đơn hàng" error={order.error} />
  }
  const { data } = order
  return (
    <OrderDetailView
      order={data}
      title={`Đơn ${data.code} | Quản trị Stride`}
      back={{ to: '/admin/don-hang', label: 'Danh sách đơn' }}
      paymentNote={adminPaymentLabel(data)}
    >
      <div className="space-y-2">
        <h2 className="font-semibold">Thao tác</h2>
        <OrderActions order={data} />
      </div>
      <div className="text-sm">
        <h2 className="font-semibold">Khách hàng</h2>
        <p>
          {data.customer.fullName} · {data.customer.email}
        </p>
      </div>
    </OrderDetailView>
  )
}
