import { Tag, type TagTone } from '@/components/display/tag.tsx'
import type { ReturnStatus } from '@/features/orders/api/returns-api.ts'

const STATUS: Record<ReturnStatus, { tone: TagTone; label: string }> = {
  REQUESTED: { tone: 'warning', label: 'Chờ duyệt' },
  APPROVED: { tone: 'info', label: 'Đã chấp nhận' },
  REJECTED: { tone: 'danger', label: 'Từ chối' },
  RECEIVED: { tone: 'info', label: 'Đã nhận hàng' },
  REFUNDED: { tone: 'success', label: 'Đã hoàn tiền' },
}

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
  return <Tag tone={STATUS[status].tone}>{STATUS[status].label}</Tag>
}
