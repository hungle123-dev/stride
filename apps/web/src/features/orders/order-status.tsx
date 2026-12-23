import { formatDateTime } from '../../shared/format-date.ts'
import { labelOf, ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import { Tag, type TagTone } from '../../shared/ui/tag.tsx'
import type { OrderDetail, OrderStatus } from './orders-api.ts'

const TONE: Record<OrderStatus, TagTone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  SHIPPING: 'info',
  DELIVERED: 'success',
  CANCELLED: 'neutral',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Tag tone={TONE[status]}>{labelOf(ORDER_STATUS_LABELS, status)}</Tag>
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
