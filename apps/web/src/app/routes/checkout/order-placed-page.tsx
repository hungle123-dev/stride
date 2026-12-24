import { useParams } from 'react-router'
import { ButtonLink } from '@/components/ui/button-link.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Icon } from '@/components/ui/icon.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { OrderTotals } from '@/features/cart/index.ts'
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
  if (order.isError) return <ErrorMessage what="đơn hàng" error={order.error} />
  const { status } = order.data
  return (
    <section className="mx-auto max-w-180 space-y-9 lg:pt-12">
      <title>Đặt hàng thành công | Stride</title>
      <div className="space-y-3">
        <span className="grid size-12 place-items-center rounded-full bg-success text-white">
          <Icon name="check" />
        </span>
        <h1 className="pt-3 pb-2 font-display-caps text-5xl lg:text-7xl">Đặt hàng thành công</h1>
        <p className="text-lg lg:text-xl">
          Mã đơn <strong className="font-medium">{order.data.code}</strong>. Stride sẽ gửi email cho
          bạn mỗi khi đơn đổi trạng thái.
        </p>
      </div>
      <OrderFacts order={order.data} />
      {status !== 'CANCELLED' && <OrderProgress status={status} />}
      <div className="space-y-6">
        <OrderItems items={order.data.items} />
        <OrderTotals
          subtotal={order.data.subtotal}
          shippingFee={order.data.shippingFee}
          total={order.data.total}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/tai-khoan/don-hang">Xem đơn của tôi</ButtonLink>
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
