import { Navigate, useParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Steps } from '@/components/display/steps.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { productListPath } from '@/features/catalog/index.ts'
import {
  OrderItems,
  OrderProgress,
  PAYMENT_METHOD_LABELS,
  useOrder,
  type OrderDetail,
} from '@/features/orders/index.ts'
import { formatAddress } from '@/utils/format-address.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

const FACT_LABEL = 'mb-1 text-sm text-neutral-500'

/** Trang đặt hàng thành công (WEB-10): `/dat-hang-thanh-cong/{code}`. Đơn online đi VNPay, không qua đây. */
export function OrderPlacedPage() {
  const { code = '' } = useParams()
  const order = useOrder(code)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isLoadingError) return <ErrorMessage what="đơn hàng" error={order.error} />
  const { status } = order.data
  if (status === 'CANCELLED' || order.data.paymentMethod === 'ONLINE') {
    return <Navigate replace to={`/tai-khoan/don-hang/${order.data.code}`} />
  }
  return (
    <section className="mx-auto max-w-180 space-y-9 lg:pt-12">
      <title>Đặt hàng thành công | Stride</title>
      <Steps current={3} />
      <div className="space-y-3">
        <span className="grid size-12 place-items-center rounded-full bg-success text-white">
          <Icon name="check" />
        </span>
        <h1 className="pt-1 text-3xl font-semibold lg:text-4xl">Cảm ơn, đơn đã đặt</h1>
        <p className="text-lg lg:text-xl">
          Mã đơn <strong className="font-medium">{order.data.code}</strong>. Stride sẽ gửi email cho
          bạn mỗi khi đơn đổi trạng thái.
        </p>
      </div>
      <OrderItems items={order.data.items} />
      <OrderFacts order={order.data} />
      <OrderProgress status={status} />
      <div className="flex flex-wrap gap-3">
        <ButtonLink to={`/tai-khoan/don-hang/${order.data.code}`}>Xem đơn hàng</ButtonLink>
        <ButtonLink to={productListPath()} variant="secondary">
          Tiếp tục mua sắm
        </ButtonLink>
      </div>
    </section>
  )
}

/** Trạng thái, cách trả tiền, tổng và địa chỉ giao: những gì khách muốn kiểm lại ngay sau khi đặt. */
function OrderFacts({ order }: { order: OrderDetail }) {
  const address = order.shippingAddress
  return (
    <dl className="grid grid-cols-2 gap-6 border-y border-neutral-200 py-9 sm:grid-cols-3">
      <div>
        <dt className={FACT_LABEL}>Trạng thái</dt>
        <dd className="font-medium">{ORDER_STATUS_LABELS[order.status]}</dd>
      </div>
      <div>
        <dt className={FACT_LABEL}>Thanh toán</dt>
        <dd className="font-medium">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
      </div>
      <div>
        <dt className={FACT_LABEL}>Tổng</dt>
        <dd className="font-medium">{formatVnd(order.total)}</dd>
      </div>
      <div className="col-span-2 sm:col-span-3">
        <dt className={FACT_LABEL}>Giao tới</dt>
        <dd>
          {address.recipientName} · {address.phone}
          <br />
          {formatAddress(address)}
        </dd>
      </div>
    </dl>
  )
}
