import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { TEXTAREA_CLASS } from '@/components/ui/field-class.ts'
import { NoticeText } from '@/components/ui/notice-text.tsx'
import { useCancelOrder } from '@/features/orders/api/use-orders.ts'
import { cancelErrorMessage } from '@/features/orders/utils/order-errors.ts'
import { readText } from '@/utils/form-data.ts'

const REASON_MAX = 500

/**
 * Huỷ đơn PENDING (FR-ORD-10). Bấm "Huỷ đơn" mới mở phần xác nhận kèm ô lý do, để một cú bấm
 * nhầm không huỷ mất đơn.
 */
export function CancelOrder({ code }: { code: string }) {
  const [confirming, setConfirming] = useState(false)
  const cancel = useCancelOrder(code)

  if (!confirming) {
    return (
      <Button variant="secondary" onClick={() => setConfirming(true)}>
        Huỷ đơn
      </Button>
    )
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    cancel.mutate(readText(new FormData(event.currentTarget), 'reason'))
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded border border-neutral-300 p-4">
      <p className="text-sm font-medium">Bạn chắc chắn muốn huỷ đơn {code}?</p>
      <label className="block text-sm">
        Lý do (không bắt buộc)
        <textarea
          name="reason"
          maxLength={REASON_MAX}
          rows={2}
          className={`mt-2 ${TEXTAREA_CLASS}`}
        />
      </label>
      <NoticeText
        notice={cancel.isError ? { tone: 'error', text: cancelErrorMessage(cancel.error) } : null}
      />
      <div className="flex gap-3">
        <Button type="submit" variant="danger" disabled={cancel.isPending}>
          {cancel.isPending ? 'Đang huỷ…' : 'Xác nhận huỷ'}
        </Button>
        <Button variant="link" onClick={() => setConfirming(false)}>
          Không huỷ
        </Button>
      </div>
    </form>
  )
}
