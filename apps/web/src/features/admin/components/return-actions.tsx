import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import type { AdminReturn, ReturnChange } from '@/features/admin/api/admin-returns-api.ts'
import { useMoveReturn } from '@/features/admin/api/use-admin-returns.ts'
import type { ReturnStatus } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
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
  const [asking, setAsking] = useState<AskedStep | null>(null)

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
  return (
    <div className="flex flex-wrap justify-end gap-2 md:flex-nowrap">
      {request.nextStatuses.map((to) => (
        <Button
          key={to}
          variant="secondary"
          size="sm"
          className="whitespace-nowrap"
          disabled={move.isPending}
          aria-label={`${ACTION_LABELS[to]}: đơn ${request.orderCode}`}
          onClick={() =>
            to === 'REJECTED' || to === 'RECEIVED' || to === 'REFUNDED'
              ? setAsking(to)
              : void send({ to })
          }
        >
          {ACTION_LABELS[to]}
        </Button>
      ))}
      {asking !== null && (
        <AskStep step={asking} request={request} onClose={() => setAsking(null)} onSend={send} />
      )}
    </div>
  )
}

/** Bước cần hỏi lại trước khi ghi: từ chối (kèm lý do), nhận hàng (có nhập kho), hoàn tiền. */
type AskedStep = 'REJECTED' | 'RECEIVED' | 'REFUNDED'

interface AskStepProps {
  step: AskedStep
  request: AdminReturn
  onClose: () => void
  onSend: (change: Omit<ReturnChange, 'id'>) => Promise<void>
}

function AskStep({ step, request, onClose, onSend }: AskStepProps) {
  const code = request.orderCode
  if (step === 'RECEIVED') {
    return (
      <ReceiveSheet
        code={code}
        onClose={onClose}
        onSubmit={(restock) => void onSend({ to: 'RECEIVED', restock })}
      />
    )
  }
  if (step === 'REJECTED') {
    return (
      <RejectSheet
        code={code}
        onClose={onClose}
        onSubmit={(note) => void onSend({ to: 'REJECTED', note })}
      />
    )
  }
  return (
    <ConfirmDialog
      title="Đã hoàn tiền cho khách?"
      description={`${formatVnd(request.refundAmount)} cho đơn ${code}. Chỉ ghi nhận sau khi đã chuyển tiền; không hoàn tác được.`}
      action="Đã hoàn tiền"
      onClose={onClose}
      onConfirm={() => void onSend({ to: 'REFUNDED' })}
    />
  )
}

function RejectSheet({
  code,
  onClose,
  onSubmit,
}: {
  code: string
  onClose: () => void
  onSubmit: (note: string) => void
}) {
  const [error, setError] = useState<string>()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const note = readText(new FormData(event.currentTarget), 'note')
    if (note === '') return setError('Nhập lý do từ chối.')
    onSubmit(note)
    onClose()
  }
  return (
    <Sheet
      title="Từ chối trả hàng"
      onClose={onClose}
      footer={
        <Button type="submit" form="reject-form" variant="danger" className="w-full">
          Xác nhận từ chối
        </Button>
      }
    >
      <form id="reject-form" noValidate onSubmit={submit} className="space-y-4 py-5 text-left">
        <p className="text-sm text-neutral-500">Đơn {code}. Khách sẽ thấy lý do này.</p>
        <Textarea label="Lý do từ chối" name="note" maxLength={500} rows={3} error={error} />
      </form>
    </Sheet>
  )
}

function ReceiveSheet({
  code,
  onClose,
  onSubmit,
}: {
  code: string
  onClose: () => void
  onSubmit: (restock: boolean) => void
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(new FormData(event.currentTarget).has('restock'))
    onClose()
  }
  return (
    <Sheet
      title="Nhận hàng trả"
      onClose={onClose}
      footer={
        <Button type="submit" form="receive-form" className="w-full">
          Xác nhận đã nhận
        </Button>
      }
    >
      <form id="receive-form" noValidate onSubmit={submit} className="space-y-4 py-5 text-left">
        <p className="text-sm text-neutral-500">Đơn {code}. Không hoàn tác được.</p>
        <Checkbox look="small" name="restock" defaultChecked>
          Hàng còn bán được (cộng lại tồn kho)
        </Checkbox>
      </form>
    </Sheet>
  )
}
