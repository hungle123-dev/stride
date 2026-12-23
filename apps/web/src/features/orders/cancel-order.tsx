import { useState, type FormEvent } from 'react'
import { readText } from '../../shared/form-data.ts'
import { Button } from '../../shared/ui/button.tsx'
import { NoticeText } from '../../shared/ui/notice-text.tsx'
import { cancelErrorMessage } from './order-errors.ts'
import { useCancelOrder } from './use-orders.ts'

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
          className="mt-1 block w-full rounded border border-neutral-300 p-2"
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
