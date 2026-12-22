import type { OrderDetail } from '../../api/orders.ts'
import { formatVnd } from '../../lib/format-vnd.ts'

/** Các dòng của đơn, đọc từ bản chụp lúc đặt (BR-11). */
export function OrderItems({ items }: { items: OrderDetail['items'] }) {
  return (
    <ul aria-label="Sản phẩm đã đặt" className="space-y-2 text-sm">
      {items.map((item) => (
        <li key={item.skuId} className="flex justify-between gap-4">
          <span>
            {item.productName} · {item.colorwayName} · Size {item.size} × {item.quantity}
          </span>
          <span>{formatVnd(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  )
}

export function ShippingAddress({ address }: { address: OrderDetail['shippingAddress'] }) {
  return (
    <div className="text-sm">
      <h2 className="font-semibold">Giao tới</h2>
      <p>
        {address.recipientName} · {address.phone}
        <br />
        {address.street}, {address.ward}, {address.district}, {address.province}
      </p>
    </div>
  )
}
