import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** Các dòng của đơn, đọc từ bản chụp lúc đặt (BR-11). */
export function OrderItems({ items }: { items: OrderDetail['items'] }) {
  return (
    <ul aria-label="Sản phẩm đã đặt" className="divide-y divide-neutral-200 text-sm">
      {items.map((item) => (
        <li key={item.skuId} className="flex gap-4 py-4 first:pt-0">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt=""
              className="size-18 shrink-0 rounded-lg bg-neutral-100 object-cover"
            />
          ) : (
            <div className="size-18 shrink-0 rounded-lg bg-neutral-100" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{item.productName}</p>
            <p className="text-neutral-500">
              {item.colorwayName} · Size {item.size} · SL {item.quantity}
            </p>
          </div>
          <p className="font-medium whitespace-nowrap">{formatVnd(item.lineTotal)}</p>
        </li>
      ))}
    </ul>
  )
}
