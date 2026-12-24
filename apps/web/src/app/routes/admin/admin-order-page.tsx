import { useParams } from 'react-router'
import { NotFoundPage } from '@/app/routes/not-found-page.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { adminPaymentLabel, OrderActions, useAdminOrder } from '@/features/admin/index.ts'
import { OrderDetailView } from '@/features/orders/index.ts'
import { isNotFound } from '@/lib/api-client.ts'

const CARD = 'rounded-xl border border-neutral-200 bg-white p-6'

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
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className={CARD}>
          <h2 className="mb-3 text-lg font-medium">Thao tác</h2>
          <OrderActions order={data} />
        </div>
        <div className={CARD}>
          <h2 className="mb-3 text-lg font-medium">Khách hàng</h2>
          <p className="font-medium">{data.customer.fullName}</p>
          <p className="text-neutral-500">{data.customer.email}</p>
        </div>
      </div>
    </OrderDetailView>
  )
}
