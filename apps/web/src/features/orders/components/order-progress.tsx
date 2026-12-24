import type { OrderStatus } from '@/features/orders/api/orders-api.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

// Đường đi bình thường của một đơn (BR-08); đơn đã huỷ không vẽ thanh này
const STEPS = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'] as const satisfies OrderStatus[]

/** Thanh bốn bước: các bước đã qua và bước hiện tại tô đen, bước sau còn xám. */
export function OrderProgress({ status }: { status: Exclude<OrderStatus, 'CANCELLED'> }) {
  const current = STEPS.indexOf(status)
  return (
    <ol aria-label="Tiến độ đơn hàng" className="grid grid-cols-4 gap-2 text-sm">
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className={
            index <= current
              ? 'border-t-4 border-ink pt-3 font-medium'
              : 'border-t-4 border-neutral-200 pt-3 text-neutral-500'
          }
        >
          {ORDER_STATUS_LABELS[step]}
        </li>
      ))}
    </ol>
  )
}
