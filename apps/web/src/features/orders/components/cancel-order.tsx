import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import { useCancelOrder } from '@/features/orders/api/use-orders.ts'
import { cancelErrorMessage } from '@/features/orders/utils/order-errors.ts'
import { REASON_MAX } from '@/features/orders/utils/reason.ts'
import { readText } from '@/utils/form-data.ts'

interface ConfirmFormProps {
  code: string
  pending: boolean
  refusal: Notice
  onSubmit: (reason: string) => void
  onDismiss: () => void
}

/**
 * Huỷ đơn PENDING (FR-ORD-10). Bấm "Huỷ đơn" mới mở phần xác nhận kèm ô lý do, để một cú bấm
 * nhầm không huỷ mất đơn. `asking`: khách đã bấm "Huỷ đơn" ở danh sách, mở sẵn phần xác nhận.
 */
export function CancelOrder({
  code,
  asking = false,
  allowed = true,
}: {
  code: string
  asking?: boolean
  /** Đơn còn huỷ được; component vẫn gắn khi không, để câu từ chối không biến mất */
  allowed?: boolean
}) {
  const [confirming, setConfirming] = useState(asking)
  // Đóng phần xác nhận thì trả focus về nút "Huỷ đơn"
  const [dismissed, setDismissed] = useState(false)
  const cancel = useCancelOrder(code)

  const refusal = cancel.isError
    ? { tone: 'error' as const, text: cancelErrorMessage(cancel.error) }
    : null
  if (!allowed) return <NoticeText notice={refusal} />
  if (!confirming) {
    return (
      <Button variant="secondary" autoFocus={dismissed} onClick={() => setConfirming(true)}>
        Huỷ đơn
      </Button>
    )
  }
  return (
    <ConfirmForm
      code={code}
      pending={cancel.isPending}
      refusal={refusal}
      onSubmit={(reason) => cancel.mutate(reason)}
      onDismiss={() => {
        cancel.reset()
        setDismissed(true)
        setConfirming(false)
      }}
    />
  )
}

function ConfirmForm({ code, pending, refusal, onSubmit, onDismiss }: ConfirmFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(readText(new FormData(event.currentTarget), 'reason'))
  }
  return (
    <form onSubmit={submit} className="w-full space-y-4 rounded-xl border-[1.5px] border-ink p-6">
      <div>
        <p className="font-medium">Bạn chắc chắn muốn huỷ đơn {code}?</p>
        {/* BR-09: huỷ là trả hàng về kho ngay, đơn không mở lại được */}
        <p className="text-sm text-neutral-600">
          Hàng sẽ được trả lại kho và không thể khôi phục đơn.
        </p>
      </div>
      <Textarea
        autoFocus
        label="Lý do (không bắt buộc)"
        name="reason"
        maxLength={REASON_MAX}
        rows={2}
      />
      <NoticeText notice={refusal} />
      <div className="flex gap-3">
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? 'Đang huỷ…' : 'Xác nhận huỷ'}
        </Button>
        <Button variant="secondary" onClick={onDismiss}>
          Không huỷ
        </Button>
      </div>
    </form>
  )
}
