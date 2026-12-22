import { useState, type FormEvent } from 'react'
import { useCancelOrder } from '../../hooks/use-orders.ts'
import { cancelErrorMessage } from '../../messages/order-errors.ts'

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
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="border border-neutral-900 px-4 py-2 text-sm font-medium"
      >
        Huỷ đơn
      </button>
    )
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    cancel.mutate(String(new FormData(event.currentTarget).get('reason') ?? '').trim())
  }
  return (
    <form onSubmit={submit} className="space-y-3 border border-neutral-300 p-4">
      <p className="text-sm font-medium">Bạn chắc chắn muốn huỷ đơn {code}?</p>
      <label className="block text-sm">
        Lý do (không bắt buộc)
        <textarea
          name="reason"
          maxLength={REASON_MAX}
          rows={2}
          className="mt-1 block w-full border border-neutral-300 p-2"
        />
      </label>
      {cancel.isError && (
        <p role="alert" className="text-sm text-red-700">
          {cancelErrorMessage(cancel.error)}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={cancel.isPending}
          className="bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {cancel.isPending ? 'Đang huỷ…' : 'Xác nhận huỷ'}
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="text-sm underline">
          Không huỷ
        </button>
      </div>
    </form>
  )
}
