import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import type { AdminOrderDetail, TransitionInput } from '@/features/admin/api/admin-orders-api.ts'
import { isStaleOrder, useTransitionOrder } from '@/features/admin/api/use-admin-orders.ts'
import type { OrderStatus } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { labelOf, ORDER_STATUS_LABELS } from '@/utils/labels.ts'
import { CarrierSelect } from './carrier-select.tsx'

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

  const [shipping, setShipping] = useState(false)

  const run = async (to: OrderStatus, extra: Omit<TransitionInput, 'to'> = {}) => {
    setNotice(null)
    try {
      await transition.mutateAsync({ to, ...extra })
      setCancelling(false)
      setShipping(false)
      setNotice({ tone: 'success', text: `Đã chuyển sang "${labelOf(ORDER_STATUS_LABELS, to)}".` })
    } catch (error) {
      const errors = formErrorsFrom(error)
      if (errors.fields['reason']) return setReasonError(errors.fields['reason'])
      setNotice({ tone: 'error', text: isStaleOrder(error) ? STALE : (errors.form ?? STALE) })
    }
  }

  // Không return sớm khi hết thao tác: bước cuối vừa bấm vẫn cần câu "Đã chuyển sang …"
  const final = order.allowedTransitions.length === 0
  // Huỷ đơn đang giao là giao thất bại: chữ trên nút và lời nhắc khác đi
  const failed = order.status === 'SHIPPING'
  return (
    <div className="space-y-3">
      {final && <p className="text-sm">Đơn đã ở trạng thái cuối, không còn thao tác nào.</p>}
      <ActionButtons
        steps={order.allowedTransitions}
        pending={transition.isPending}
        shipping={shipping}
        cancelling={cancelling}
        cancelLabel={failed ? 'Giao thất bại' : 'Huỷ đơn'}
        onShip={() => setShipping((open) => !open)}
        onCancel={() => setCancelling((open) => !open)}
        onStep={(to) => void run(to)}
      />
      {/* Đơn đổi ở nơi khác thì không còn bước giao: form đóng theo */}
      {shipping && order.allowedTransitions.includes('SHIPPING') && (
        <ShipForm
          pending={transition.isPending}
          onSubmit={(shipment) => run('SHIPPING', shipment)}
        />
      )}
      {cancelling && (
        <CancelForm
          // FR-ADM-06: chỉ đơn còn chờ xác nhận mới huỷ được mà không cần lý do
          required={order.status !== 'PENDING'}
          failed={failed}
          pending={transition.isPending}
          error={reasonError}
          onError={setReasonError}
          onSubmit={(extra) => run('CANCELLED', extra)}
        />
      )}
      <NoticeText notice={notice} />
    </div>
  )
}

interface ActionButtonsProps {
  steps: OrderStatus[]
  pending: boolean
  shipping: boolean
  cancelling: boolean
  cancelLabel: string
  onShip: () => void
  onCancel: () => void
  onStep: (to: OrderStatus) => void
}

/** Huỷ và giao hàng mở form bên dưới; bước khác chạy ngay. */
function ActionButtons(props: ActionButtonsProps) {
  const label = (to: OrderStatus) => ACTION_LABELS[to] ?? labelOf(ORDER_STATUS_LABELS, to)
  const [delivering, setDelivering] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      {delivering && (
        <ConfirmDialog
          title="Đơn đã giao xong?"
          description="Không hoàn tác được. Đơn COD sẽ được ghi là đã thu tiền."
          action="Đã giao xong"
          onClose={() => setDelivering(false)}
          onConfirm={() => props.onStep('DELIVERED')}
        />
      )}
      {props.steps.map((to) => {
        if (to === 'CANCELLED')
          return (
            <Button
              key={to}
              variant="secondary"
              className="text-danger"
              aria-expanded={props.cancelling}
              onClick={props.onCancel}
            >
              {props.cancelLabel}
            </Button>
          )
        if (to === 'SHIPPING')
          return (
            <Button key={to} aria-expanded={props.shipping} onClick={props.onShip}>
              {label(to)}
            </Button>
          )
        return (
          <Button
            key={to}
            disabled={props.pending}
            onClick={() => (to === 'DELIVERED' ? setDelivering(true) : props.onStep(to))}
          >
            {label(to)}
          </Button>
        )
      })}
    </div>
  )
}

interface CancelFormProps {
  required: boolean
  failed: boolean
  pending: boolean
  error: string | undefined
  onError: (message: string | undefined) => void
  onSubmit: (extra: Pick<TransitionInput, 'reason' | 'restock'>) => Promise<void>
}

function CancelForm({ required, failed, pending, error, onError, onSubmit }: CancelFormProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const reason = readText(data, 'reason')
    if (required && reason === '') return onError('Nhập lý do huỷ đơn.')
    onError(undefined)
    void onSubmit({
      ...(reason !== '' && { reason }),
      ...(failed && { restock: data.has('restock') }),
    })
  }
  return (
    <form
      noValidate
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-danger/40 bg-white p-6"
    >
      {failed && (
        <>
          <p className="text-sm">Chỉ xác nhận khi đã biết số phận của hàng.</p>
          <Checkbox look="small" name="restock" defaultChecked>
            Hàng đã về kho và còn bán được (cộng lại tồn kho)
          </Checkbox>
        </>
      )}
      <Textarea
        label={`Lý do huỷ${required ? ' (bắt buộc)' : ' (không bắt buộc)'}`}
        name="reason"
        rows={2}
        maxLength={500}
        error={error}
      />
      <Button type="submit" variant="danger" disabled={pending}>
        Xác nhận huỷ
      </Button>
    </form>
  )
}

function ShipForm({
  pending,
  onSubmit,
}: {
  pending: boolean
  onSubmit: (shipment: { trackingCode: string; carrier: string }) => Promise<void>
}) {
  const [error, setError] = useState<string>()
  const [carrierError, setCarrierError] = useState<string>()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const trackingCode = readText(data, 'trackingCode')
    const carrier = readText(data, 'carrier')
    setCarrierError(carrier === '' ? 'Chọn hãng vận chuyển.' : undefined)
    setError(trackingCode === '' ? 'Nhập mã vận đơn.' : undefined)
    if (carrier !== '' && trackingCode !== '') void onSubmit({ trackingCode, carrier })
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-3">
      <CarrierSelect error={carrierError} />
      <TextField name="trackingCode" label="Mã vận đơn" maxLength={50} error={error} />
      <Button type="submit" disabled={pending}>
        Xác nhận giao
      </Button>
    </form>
  )
}
