import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { TEXTAREA_CLASS } from '@/components/forms/field-class.ts'
import type { AdminOrderDetail } from '@/features/admin/api/admin-orders-api.ts'
import { isStaleOrder, useTransitionOrder } from '@/features/admin/api/use-admin-orders.ts'
import type { OrderStatus } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { labelOf, ORDER_STATUS_LABELS } from '@/utils/labels.ts'

const ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Xác nhận đơn',
  SHIPPING: 'Giao cho vận chuyển',
  DELIVERED: 'Đã giao xong',
}

const STALE =
  'Đơn vừa được cập nhật ở nơi khác nên thao tác chưa được áp dụng. Đã tải lại đơn: kiểm tra trạng thái rồi thao tác lại.'

/** Nút chuyển trạng thái của nhân viên (WEB-16): chỉ các bước `allowedTransitions` cho phép. */
export function OrderActions({ order }: { order: AdminOrderDetail }) {
  const transition = useTransitionOrder(order)
  const [notice, setNotice] = useState<Notice>(null)
  const [cancelling, setCancelling] = useState(false)
  const [reasonError, setReasonError] = useState<string | undefined>()

  const run = async (to: OrderStatus, reason?: string) => {
    setNotice(null)
    try {
      await transition.mutateAsync({ to, ...(reason !== undefined && { reason }) })
      setCancelling(false)
      setNotice({ tone: 'success', text: `Đã chuyển sang "${labelOf(ORDER_STATUS_LABELS, to)}".` })
    } catch (error) {
      const errors = formErrorsFrom(error)
      if (errors.fields['reason']) return setReasonError(errors.fields['reason'])
      setNotice({ tone: 'error', text: isStaleOrder(error) ? STALE : (errors.form ?? STALE) })
    }
  }

  // Không return sớm khi hết thao tác: bước cuối vừa bấm vẫn cần câu "Đã chuyển sang …"
  const final = order.allowedTransitions.length === 0
  return (
    <div className="space-y-3">
      {final && <p className="text-sm">Đơn đã ở trạng thái cuối, không còn thao tác nào.</p>}
      <div className="flex flex-col gap-2">
        {order.allowedTransitions.map((to) =>
          to === 'CANCELLED' ? (
            <Button
              key={to}
              variant="secondary"
              className="text-danger"
              aria-expanded={cancelling}
              onClick={() => setCancelling((open) => !open)}
            >
              Huỷ đơn
            </Button>
          ) : (
            <Button key={to} disabled={transition.isPending} onClick={() => void run(to)}>
              {ACTION_LABELS[to] ?? labelOf(ORDER_STATUS_LABELS, to)}
            </Button>
          ),
        )}
      </div>
      {cancelling && (
        <CancelForm
          // FR-ADM-06: huỷ đơn đã xác nhận phải có lý do; đơn còn chờ thì không bắt buộc
          required={order.status === 'CONFIRMED'}
          pending={transition.isPending}
          error={reasonError}
          onError={setReasonError}
          onSubmit={(reason) => run('CANCELLED', reason)}
        />
      )}
      <NoticeText notice={notice} />
    </div>
  )
}

interface CancelFormProps {
  required: boolean
  pending: boolean
  error: string | undefined
  onError: (message: string | undefined) => void
  onSubmit: (reason: string | undefined) => Promise<void>
}

function CancelForm({ required, pending, error, onError, onSubmit }: CancelFormProps) {
  const id = useId()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const reason = readText(new FormData(event.currentTarget), 'reason')
    if (required && reason === '') return onError('Nhập lý do huỷ đơn đã xác nhận.')
    onError(undefined)
    void onSubmit(reason === '' ? undefined : reason)
  }
  return (
    <form
      noValidate
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-danger/40 bg-white p-6"
    >
      <label htmlFor={id} className="block text-sm font-medium">
        Lý do huỷ{required ? ' (bắt buộc)' : ' (không bắt buộc)'}
      </label>
      <textarea
        id={id}
        name="reason"
        rows={2}
        maxLength={500}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={TEXTAREA_CLASS}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="danger" disabled={pending}>
        Xác nhận huỷ
      </Button>
    </form>
  )
}
