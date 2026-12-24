import { Link } from 'react-router'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** Các dòng của đơn, đọc từ bản chụp lúc đặt (BR-11). */
export function OrderItems({
  items,
  reviewable = false,
}: {
  items: OrderDetail['items']
  /** Đơn đã giao: mỗi dòng có lối viết đánh giá (BR-19). */
  reviewable?: boolean
}) {
  return (
    <ul
      aria-label="Sản phẩm đã đặt"
      className="divide-y divide-neutral-200 border-y border-neutral-200"
    >
      {items.map((item) => (
        <li key={item.skuId} className="flex items-center gap-6 py-6">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt=""
              className="size-24 shrink-0 rounded-lg bg-neutral-100 object-cover"
            />
          ) : (
            <div className="size-24 shrink-0 rounded-lg bg-neutral-100" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{item.productName}</p>
            <p className="text-sm text-neutral-500">
              {item.colorwayName} · Size {item.size} · Mã {item.styleCode} · SL {item.quantity}
            </p>
            {reviewable && (
              <Link
                to={`/san-pham/${item.productSlug}?mau=${item.styleCode}#danh-gia`}
                className="text-sm font-medium underline underline-offset-4"
              >
                Viết đánh giá <span className="sr-only">{item.productName}</span>
              </Link>
            )}
          </div>
          <p className="font-medium whitespace-nowrap">{formatVnd(item.lineTotal)}</p>
        </li>
      ))}
    </ul>
  )
}
