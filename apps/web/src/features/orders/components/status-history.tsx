import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { labelOf, ORDER_STATUS_LABELS } from '@/utils/labels.ts'

/** Lịch sử trạng thái theo thời gian, cũ trước (FR-ORD-11). */
export function StatusHistory({ history }: { history: OrderDetail['history'] }) {
  return (
    <ol
      aria-label="Lịch sử trạng thái"
      className="space-y-3 border-l-2 border-neutral-200 pl-4 text-sm"
    >
      {history.map((entry) => (
        <li key={`${entry.toStatus}-${entry.createdAt}`}>
          <span className="font-medium">{labelOf(ORDER_STATUS_LABELS, entry.toStatus)}</span>
          <span className="text-neutral-500"> · {formatDateTime(entry.createdAt)}</span>
          {entry.actor && <span className="text-neutral-500"> · {entry.actor}</span>}
          {entry.reason && <p className="text-neutral-500">Lý do: {entry.reason}</p>}
        </li>
      ))}
    </ol>
  )
}
