import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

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
