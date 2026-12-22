import { Link, useParams } from 'react-router'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { OrderSummary } from '../components/cart/order-summary.tsx'
import { useOrder } from '../hooks/use-orders.ts'
import { productListPath } from '../lib/catalog-links.ts'
import { formatVnd } from '../lib/format-vnd.ts'

/** Trang đặt hàng thành công (WEB-10): `/dat-hang-thanh-cong/{code}`. */
export function OrderPlacedPage() {
  const { code = '' } = useParams()
  const order = useOrder(code)

  if (order.isPending) return <p>Đang tải đơn hàng…</p>
  if (order.isError) return <ErrorMessage what="đơn hàng" error={order.error} />
  const { shippingAddress: address } = order.data
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <title>Đặt hàng thành công | Stride</title>
      <h1 className="text-2xl font-bold">Đặt hàng thành công</h1>
      <p>
        Mã đơn hàng của bạn là <strong>{order.data.code}</strong>. Bạn thanh toán khi nhận hàng.
      </p>
      <div className="text-sm">
        <h2 className="font-semibold">Giao tới</h2>
        <p>
          {address.recipientName} · {address.phone}
          <br />
          {address.street}, {address.ward}, {address.district}, {address.province}
        </p>
      </div>
      <ul aria-label="Sản phẩm đã đặt" className="space-y-2 text-sm">
        {order.data.items.map((item) => (
          <li key={item.skuId} className="flex justify-between gap-4">
            <span>
              {item.productName} · {item.colorwayName} · Size {item.size} × {item.quantity}
            </span>
            <span>{formatVnd(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <OrderSummary
        subtotal={order.data.subtotal}
        shippingFee={order.data.shippingFee}
        total={order.data.total}
      />
      <div className="flex gap-4">
        <Link to="/tai-khoan/don-hang" className="bg-neutral-900 px-6 py-3 text-white">
          Xem đơn của tôi
        </Link>
        <Link to={productListPath()} className="px-6 py-3 underline">
          Tiếp tục mua sắm
        </Link>
      </div>
    </section>
  )
}
