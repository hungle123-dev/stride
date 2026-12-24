import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { TEXTAREA_CLASS } from '@/components/forms/field-class.ts'
import { useCancelOrder } from '@/features/orders/api/use-orders.ts'
import { cancelErrorMessage } from '@/features/orders/utils/order-errors.ts'
import { readText } from '@/utils/form-data.ts'

const REASON_MAX = 500

/**
 * Huỷ đơn PENDING (FR-ORD-10). Bấm "Huỷ đơn" mới mở phần xác nhận kèm ô lý do, để một cú bấm
 * nhầm không huỷ mất đơn. `asking`: khách đã bấm "Huỷ đơn" ở danh sách, mở sẵn phần xác nhận.
 */
export function CancelOrder({ code, asking = false }: { code: string; asking?: boolean }) {
  const [confirming, setConfirming] = useState(asking)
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
    <form onSubmit={submit} className="w-full space-y-4 rounded-xl border-[1.5px] border-ink p-6">
      <div>
        <p className="font-medium">Bạn chắc chắn muốn huỷ đơn {code}?</p>
        {/* BR-09: huỷ là trả hàng về kho ngay, đơn không mở lại được */}
        <p className="text-sm text-neutral-600">
          Hàng sẽ được trả lại kho và không thể khôi phục đơn.
        </p>
      </div>
      <label className="block text-sm font-medium">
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
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          Không huỷ
        </Button>
      </div>
    </form>
  )
}
