import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminOrderDetail } from '@/features/admin/api/admin-orders-api.ts'
import { isStaleOrder, useUpdateTracking } from '@/features/admin/api/use-admin-orders.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'
import { CarrierSelect } from './carrier-select.tsx'

const STALE = 'Đơn vừa được cập nhật ở nơi khác. Đã tải lại, hãy kiểm tra rồi lưu lại.'

/** Mã vận đơn ở trang đơn của nhân viên; đơn đang giao thì sửa được (FR-ADM-18). */
export function TrackingCode({ order }: { order: AdminOrderDetail }) {
  const [editing, setEditing] = useState(false)
  const editable = order.status === 'SHIPPING'

  if (editing && editable) return <TrackingForm order={order} onClose={() => setEditing(false)} />
  if (!order.trackingCode && !editable) return null
  return (
    <p className="wrap-anywhere">
      <span className="text-neutral-500">Mã vận đơn: </span>
      <span>{order.trackingCode}</span>
      {order.carrier && <span className="text-neutral-500"> · {order.carrier.name}</span>}
      {editable && (
        <Button variant="secondary" size="sm" className="ml-2" onClick={() => setEditing(true)}>
          Sửa mã
        </Button>
      )}
    </p>
  )
}

function TrackingForm({ order, onClose }: { order: AdminOrderDetail; onClose: () => void }) {
  const update = useUpdateTracking(order)
  const [error, setError] = useState<string>()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const trackingCode = readText(data, 'trackingCode')
    const carrier = readText(data, 'carrier')
    if (trackingCode === '') return setError('Nhập mã vận đơn.')
    setError(undefined)
    try {
      await update.mutateAsync({ trackingCode, ...(carrier !== '' && { carrier }) })
      onClose()
    } catch (failure) {
      const { fields, form } = formErrorsFrom(failure)
      setError(isStaleOrder(failure) ? STALE : (fields['trackingCode'] ?? form))
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="my-2 space-y-2">
      <CarrierSelect defaultValue={order.carrier?.code} />
      <TextField
        name="trackingCode"
        label="Mã vận đơn"
        defaultValue={order.trackingCode ?? ''}
        maxLength={50}
        error={error}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={update.isPending}>
          Lưu mã
        </Button>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Thôi
        </Button>
      </div>
    </form>
  )
}
