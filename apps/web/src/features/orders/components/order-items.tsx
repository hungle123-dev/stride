import type { ReactNode } from 'react'
import { OrderPhoto } from '@/components/display/order-photo.tsx'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'

/** Các dòng của đơn, đọc từ bản chụp lúc đặt (BR-11). */
export function OrderItems({
  items,
  action,
}: {
  items: OrderDetail['items']
  /** Lối đi thêm dưới mỗi dòng, ví dụ đánh giá món đã nhận. */
  action?: (item: OrderDetail['items'][number]) => ReactNode
}) {
  return (
    <ul
      aria-label="Sản phẩm đã đặt"
      className="divide-y divide-neutral-200 border-y border-neutral-200"
    >
      {items.map((item) => (
        <li
          key={item.skuId}
          className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-1 py-5 sm:flex sm:items-center sm:gap-6"
        >
          <OrderPhoto
            url={item.imageUrl}
            className="row-span-2 size-16 sm:size-24 shrink-0 rounded-lg"
          />
          <div className="min-w-0 flex-1 wrap-anywhere">
            <p className="font-medium">{item.productName}</p>
            <p className="text-sm text-neutral-500">
              {item.colorwayName} · {sizeLabel(item.size, 'Size ')} · Mã {item.styleCode} · SL{' '}
              {item.quantity}
            </p>
            {action?.(item)}
          </div>
          <p className="col-start-2 font-medium whitespace-nowrap">{formatVnd(item.lineTotal)}</p>
        </li>
      ))}
    </ul>
  )
}
