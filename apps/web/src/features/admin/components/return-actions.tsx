import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import type { AdminReturn, ReturnChange } from '@/features/admin/api/admin-returns-api.ts'
import { useMoveReturn } from '@/features/admin/api/use-admin-returns.ts'
import type { ReturnStatus } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'

const ACTION_LABELS: Record<ReturnStatus, string> = {
  REQUESTED: 'Mở lại',
  APPROVED: 'Chấp nhận',
  REJECTED: 'Từ chối',
  RECEIVED: 'Đã nhận hàng',
  REFUNDED: 'Đã hoàn tiền',
}
const ERRORS = { INVALID_TRANSITION: 'Yêu cầu này vừa được người khác xử lý.' }

/** Nút cho các bước tiếp theo server cho phép (FR-RET-02); từ chối thì hỏi lý do trước. */
export function ReturnActions({
  request,
  onNotice,
}: {
  request: AdminReturn
  onNotice: (notice: Notice) => void
}) {
  const move = useMoveReturn()
  const [rejecting, setRejecting] = useState(false)

  const send = async (change: Omit<ReturnChange, 'id'>) => {
    onNotice(null)
    try {
      await move.mutateAsync({ id: request.id, ...change })
      const done = `Đã cập nhật yêu cầu của đơn ${request.orderCode}.`
      onNotice({ tone: 'success', text: done })
    } catch (error) {
      const text = messageFor(error, ERRORS, 'Không đổi được, hãy thử lại.')
      onNotice({ tone: 'error', text })
    }
  }
  if (rejecting) {
    const reject = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const note = readText(new FormData(event.currentTarget), 'note')
      void send({ to: 'REJECTED', note })
    }
    return (
      <form onSubmit={reject} className="w-full space-y-2 text-left">
        <Textarea label="Lý do từ chối" name="note" required maxLength={500} rows={2} />
        <div className="flex justify-end gap-2">
          <Button type="submit" variant="danger" size="sm" disabled={move.isPending}>
            Xác nhận từ chối
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRejecting(false)}>
            Đóng
          </Button>
        </div>
      </form>
    )
  }
  return (
    <div className="flex flex-wrap justify-end gap-2 md:flex-nowrap">
      {request.nextStatuses.map((to) => (
        <Button
          key={to}
          variant="secondary"
          size="sm"
          disabled={move.isPending}
          aria-label={`${ACTION_LABELS[to]}: đơn ${request.orderCode}`}
          onClick={() => (to === 'REJECTED' ? setRejecting(true) : void send({ to }))}
        >
          {ACTION_LABELS[to]}
        </Button>
      ))}
    </div>
  )
}
