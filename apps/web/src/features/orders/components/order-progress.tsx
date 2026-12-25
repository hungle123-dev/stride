import type { OrderDetail, OrderStatus } from '@/features/orders/api/orders-api.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

// Đường đi bình thường của một đơn (BR-08); đơn đã huỷ không vẽ thanh này
const STEPS = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'] as const satisfies OrderStatus[]

/**
 * Thanh bốn bước: các bước đã qua và bước hiện tại tô đen, bước sau còn xám. Có `history` thì ghi
 * thời điểm đơn tới từng bước.
 */
export function OrderProgress({
  status,
  history,
}: {
  status: Exclude<OrderStatus, 'CANCELLED'>
  history?: OrderDetail['history']
}) {
  const current = STEPS.indexOf(status)
  return (
    <ol aria-label="Tiến độ đơn hàng" className="grid grid-cols-4 gap-2 text-xs sm:text-sm">
      {STEPS.map((step, index) => {
        const reachedAt = history?.find((entry) => entry.toStatus === step)?.createdAt
        return (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={`border-t-4 pt-3 ${index <= current ? 'border-ink' : 'border-neutral-200'}`}
          >
            <span className={`block ${index <= current ? 'font-medium' : 'text-neutral-500'}`}>
              {ORDER_STATUS_LABELS[step]}
            </span>
            {reachedAt !== undefined && (
              <time dateTime={reachedAt} className="flex flex-wrap gap-x-1 text-neutral-500">
                {formatDateTime(reachedAt)
                  .split(' ')
                  .map((part) => (
                    <span key={part} className="whitespace-nowrap">
                      {part}
                    </span>
                  ))}
              </time>
            )}
          </li>
        )
      })}
    </ol>
  )
}
