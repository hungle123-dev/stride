import { useId, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { LABEL_CLASS, TEXTAREA_CLASS } from '@/components/ui/field-class.ts'
import { NoticeText } from '@/components/ui/notice-text.tsx'
import type { PlaceOrderInput } from '@/features/orders/api/orders-api.ts'
import { PAYMENT_METHOD_LABELS } from '@/features/orders/utils/payment-labels.ts'
import { readText } from '@/utils/form-data.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

type PaymentMethod = PlaceOrderInput['paymentMethod']

const NOTE_MAX = 500
const METHODS: readonly PaymentMethod[] = ['COD', 'ONLINE']
// Không ghi số phút giữ đơn: thời hạn là cấu hình ở server (BR-14)
const HINTS: Record<PaymentMethod, string> = {
  COD: 'Trả tiền mặt cho người giao hàng khi nhận hàng.',
  ONLINE: 'Chuyển sang VNPay để trả bằng thẻ hoặc mã QR. Đơn chưa trả trong thời hạn sẽ tự huỷ.',
}
const STEP_TITLE = 'mb-6 text-xl font-medium'

interface PlaceOrderFormProps {
  busy: boolean
  total: number
  error: string | null
  onSubmit: (choice: { note: string; paymentMethod: PaymentMethod }) => void
}

/** Bước 2 và 3 của thanh toán (WEB-10, WEB-22): chọn cách trả tiền, ghi chú, rồi đặt hàng. */
export function PlaceOrderForm({ busy, total, error, onSubmit }: PlaceOrderFormProps) {
  const handle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const paymentMethod = readText(data, 'paymentMethod') === 'ONLINE' ? 'ONLINE' : 'COD'
    onSubmit({ note: readText(data, 'note'), paymentMethod })
  }
  return (
    <form onSubmit={handle}>
      <section className="border-b border-neutral-200 py-9">
        <h2 className={STEP_TITLE}>2. Thanh toán</h2>
        <fieldset className="space-y-3">
          <legend className="sr-only">Phương thức thanh toán</legend>
          {METHODS.map((method) => (
            <PaymentOption key={method} method={method} />
          ))}
        </fieldset>
      </section>
      <section className="space-y-6 pt-9">
        <h2 className={STEP_TITLE}>3. Xem lại và đặt hàng</h2>
        <label className={`${LABEL_CLASS} space-y-2`}>
          <span className="block">Ghi chú cho đơn hàng (không bắt buộc)</span>
          <textarea name="note" maxLength={NOTE_MAX} rows={3} className={TEXTAREA_CLASS} />
        </label>
        <NoticeText notice={error === null ? null : { tone: 'error', text: error }} />
        {/* Màn hẹp: tóm tắt đơn nằm dưới nút, nên nhắc tổng tiền ngay trước khi bấm */}
        <p className="flex justify-between text-lg font-medium lg:hidden">
          <span>Tổng cần trả</span>
          <span>{formatVnd(total)}</span>
        </p>
        <Button type="submit" size="block" disabled={busy} className="lg:max-w-100">
          {busy ? 'Đang đặt hàng…' : 'Đặt hàng'}
        </Button>
      </section>
    </form>
  )
}

/** Cả thẻ bấm được; tên của ô chọn chỉ là tên phương thức, câu giải thích gắn bằng `describedby`. */
function PaymentOption({ method }: { method: PaymentMethod }) {
  const id = useId()
  return (
    <label className="flex cursor-pointer gap-4 rounded-lg border border-neutral-300 p-6 hover:border-ink has-checked:border-[1.5px] has-checked:border-ink">
      <input
        type="radio"
        name="paymentMethod"
        value={method}
        defaultChecked={method === 'COD'}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-hint`}
        className="mt-1 size-4 accent-ink"
      />
      <span>
        <span id={`${id}-name`} className="block font-medium">
          {PAYMENT_METHOD_LABELS[method]}
        </span>
        <span id={`${id}-hint`} className="block text-sm text-neutral-500">
          {HINTS[method]}
        </span>
      </span>
    </label>
  )
}
