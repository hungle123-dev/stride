import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import type { ReturnRequest } from '@/features/orders/api/returns-api.ts'
import { useRequestReturn, useReturns } from '@/features/orders/api/use-returns.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { returnErrorMessage } from '../utils/order-errors.ts'
import { ReturnForm } from './return-form.tsx'
import { ReturnStatusBadge } from './return-status-badge.tsx'

/** Đổi trả của một đơn đã giao (FR-RET-01): yêu cầu đã gửi và lối gửi yêu cầu mới. */
export function OrderReturns({ order }: { order: OrderDetail }) {
  const returns = useReturns(order.code)
  // Giữ ở đây: bị từ chối thì form có thể biến mất, câu lý do phải ở lại
  const send = useRequestReturn(order.code)
  const [asking, setAsking] = useState(false)

  if (returns.isPending) return null
  if (returns.isLoadingError) return <ErrorMessage what="yêu cầu trả hàng" error={returns.error} />
  const { returnableUntil, returnable, requests } = returns.data
  if (returnableUntil === null && requests.length === 0 && !send.isError) return null

  const names = new Map(
    order.items.map((item) => [
      item.skuId,
      `${item.productName} (${item.colorwayName}, ${sizeLabel(item.size, 'size ')})`,
    ]),
  )
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Trả hàng, hoàn tiền</h2>
      {requests.length > 0 && (
        <ul aria-label="Yêu cầu trả hàng" className="space-y-3">
          {requests.map((request) => (
            <RequestCard key={request.id} request={request} names={names} />
          ))}
        </ul>
      )}
      {returnableUntil === null && send.isError && (
        <NoticeText notice={{ tone: 'error', text: returnErrorMessage(send.error) }} />
      )}
      {returnableUntil !== null &&
        (asking ? (
          <ReturnForm
            send={send}
            needsBank={order.paymentMethod === 'COD'}
            lines={returnable.map((line) => ({ ...line, name: names.get(line.skuId) ?? '' }))}
            onClose={() => setAsking(false)}
          />
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-neutral-500">
              Gửi yêu cầu trước {formatDateTime(returnableUntil)}. Phí giao không được hoàn.
            </p>
            <Button variant="secondary" onClick={() => setAsking(true)}>
              Yêu cầu trả hàng
            </Button>
          </div>
        ))}
    </div>
  )
}

function RequestCard({ request, names }: { request: ReturnRequest; names: Map<string, string> }) {
  return (
    <li className="space-y-2 rounded-xl border border-neutral-200 p-4 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ReturnStatusBadge status={request.status} />
        <span className="text-neutral-500">{formatDateTime(request.createdAt)}</span>
      </div>
      <ul>
        {request.items.map((line) => (
          <li key={line.skuId}>
            {line.quantity} × {names.get(line.skuId)}
          </li>
        ))}
      </ul>
      <p className="text-neutral-500">Lý do: {request.reason}</p>
      {request.status === 'REJECTED' ? (
        <p>Stride từ chối: {request.note}</p>
      ) : (
        <p className="font-medium">Số tiền hoàn: {formatVnd(request.refundAmount)}</p>
      )}
    </li>
  )
}
