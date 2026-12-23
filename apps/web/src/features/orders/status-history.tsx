import { formatDateTime } from '../../shared/format-date.ts'
import { labelOf, ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import type { OrderDetail } from './orders-api.ts'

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
