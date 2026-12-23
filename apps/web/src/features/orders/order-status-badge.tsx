import { labelOf, ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import { Tag, type TagTone } from '../../shared/ui/tag.tsx'
import type { OrderStatus } from './orders-api.ts'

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
