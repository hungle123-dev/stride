import { useParams } from 'react-router'
import { ButtonLink } from '../../shared/ui/button-link.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { OrderTotals } from '../cart/index.ts'
import { productListPath } from '../catalog/index.ts'
import { OrderItems } from './order-items.tsx'
import { ShippingAddress } from './shipping-address.tsx'
import { useOrder } from './use-orders.ts'

/** Trang đặt hàng thành công (WEB-10): `/dat-hang-thanh-cong/{code}`. */
export function OrderPlacedPage() {
  const { code = '' } = useParams()
  const order = useOrder(code)

  if (order.isPending) return <LoadingMessage what="đơn hàng" />
  if (order.isError) return <ErrorMessage what="đơn hàng" error={order.error} />
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <title>Đặt hàng thành công | Stride</title>
      <h1 className="text-2xl font-bold">Đặt hàng thành công</h1>
      <p>
        Mã đơn hàng của bạn là <strong>{order.data.code}</strong>. Bạn thanh toán khi nhận hàng.
      </p>
      <ShippingAddress address={order.data.shippingAddress} />
      <OrderItems items={order.data.items} />
      <OrderTotals
        subtotal={order.data.subtotal}
        shippingFee={order.data.shippingFee}
        total={order.data.total}
      />
      <div className="flex gap-4">
        <ButtonLink to="/tai-khoan/don-hang">Xem đơn của tôi</ButtonLink>
        <ButtonLink to={productListPath()} variant="link" className="self-center">
          Tiếp tục mua sắm
        </ButtonLink>
      </div>
    </section>
  )
}
