import { useId, useState, type FormEvent } from 'react'
import { formErrorsFrom } from '../../shared/form-errors.ts'
import { labelOf, ORDER_STATUS_LABELS } from '../../shared/labels.ts'
import type { OrderStatus } from '../orders/index.ts'
import type { AdminOrderDetail } from './admin-orders-api.ts'
import { isStaleOrder, useTransitionOrder } from './use-admin-orders.ts'

const ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Xác nhận đơn',
  SHIPPING: 'Giao cho vận chuyển',
  DELIVERED: 'Đã giao xong',
}

type Notice = { text: string; error: boolean } | null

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
      setNotice({ text: `Đã chuyển sang "${labelOf(ORDER_STATUS_LABELS, to)}".`, error: false })
    } catch (error) {
      const errors = formErrorsFrom(error)
      if (errors.fields['reason']) return setReasonError(errors.fields['reason'])
      setNotice({ text: isStaleOrder(error) ? STALE : (errors.form ?? STALE), error: true })
    }
  }

  // Không return sớm khi hết thao tác: bước cuối vừa bấm vẫn cần câu "Đã chuyển sang …"
  const final = order.allowedTransitions.length === 0
  return (
    <div className="space-y-3">
      {final && <p className="text-sm">Đơn đã ở trạng thái cuối, không còn thao tác nào.</p>}
      <div className="flex flex-wrap gap-2">
        {order.allowedTransitions.map((to) =>
          to === 'CANCELLED' ? (
            <button
              key={to}
              type="button"
              aria-expanded={cancelling}
              onClick={() => setCancelling((open) => !open)}
              className="rounded border border-red-700 px-4 py-2 text-sm text-red-700"
            >
              Huỷ đơn
            </button>
          ) : (
            <button
              key={to}
              type="button"
              disabled={transition.isPending}
              onClick={() => void run(to)}
              className="rounded bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              {ACTION_LABELS[to] ?? labelOf(ORDER_STATUS_LABELS, to)}
            </button>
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
      {notice?.error ? (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {notice.text}
        </p>
      ) : (
        <p aria-live="polite" className="text-sm text-green-800">
          {notice?.text}
        </p>
      )}
    </div>
  )
}

function CancelForm({
  required,
  pending,
  error,
  onError,
  onSubmit,
}: {
  required: boolean
  pending: boolean
  error: string | undefined
  onError: (message: string | undefined) => void
  onSubmit: (reason: string | undefined) => Promise<void>
}) {
  const id = useId()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim()
    if (required && reason === '') return onError('Nhập lý do huỷ đơn đã xác nhận.')
    onError(undefined)
    void onSubmit(reason === '' ? undefined : reason)
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-2 rounded border border-red-200 p-4">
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
        className="block w-full rounded border border-neutral-300 px-3 py-2 text-sm aria-invalid:border-red-600"
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-60"
      >
        Xác nhận huỷ
      </button>
    </form>
  )
}
