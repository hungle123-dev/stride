import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatAddress } from '@/utils/format-address.ts'

/** Địa chỉ đã chụp vào đơn lúc đặt (FR-ORD-07): sửa sổ địa chỉ sau đó không đổi đơn cũ. */
export function ShippingAddress({ address }: { address: OrderDetail['shippingAddress'] }) {
  return (
    <div className="text-sm">
      <h2 className="font-semibold">Giao tới</h2>
      <p>
        {address.recipientName} · {address.phone}
        <br />
        {formatAddress(address)}
      </p>
    </div>
  )
}
