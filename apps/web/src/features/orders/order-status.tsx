import type { OrderDetail, OrderStatus } from './orders-api.ts'
import { formatDateTime } from '../../shared/format-date.ts'
import { labelOf, ORDER_STATUS_LABELS } from '../../shared/labels.ts'

const TONE: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  CONFIRMED: 'bg-blue-100 text-blue-900',
  SHIPPING: 'bg-blue-100 text-blue-900',
  DELIVERED: 'bg-green-100 text-green-900',
  CANCELLED: 'bg-neutral-200 text-neutral-700',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${TONE[status]}`}>
      {labelOf(ORDER_STATUS_LABELS, status)}
    </span>
  )
}

/** Lịch sử trạng thái theo thời gian, cũ trước (FR-ORD-11). */
export function StatusHistory({ history }: { history: OrderDetail['history'] }) {
  return (
    <ol
      aria-label="Lịch sử trạng thái"
      className="space-y-2 border-l border-neutral-300 pl-4 text-sm"
    >
      {history.map((entry) => (
        <li key={`${entry.toStatus}-${entry.createdAt}`}>
          <span className="font-medium">{labelOf(ORDER_STATUS_LABELS, entry.toStatus)}</span>
          <span className="text-neutral-600"> · {formatDateTime(entry.createdAt)}</span>
          {entry.reason && <p className="text-neutral-600">Lý do: {entry.reason}</p>}
        </li>
      ))}
    </ol>
  )
}
