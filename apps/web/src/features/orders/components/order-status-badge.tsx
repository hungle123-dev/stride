import { Tag, type TagTone } from '@/components/display/tag.tsx'
import type { OrderStatus } from '@/features/orders/api/orders-api.ts'
import { labelOf, ORDER_STATUS_LABELS } from '@/utils/labels.ts'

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
