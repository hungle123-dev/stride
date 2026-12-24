import { useId, type FormEvent } from 'react'
import { ChoiceCard } from '@/components/forms/choice-card.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import type { ShippingMethod } from '@/features/cart/index.ts'
import type { PlaceOrderInput } from '@/features/orders/api/orders-api.ts'
import { PAYMENT_METHOD_LABELS, SHIPPING_LABELS } from '@/features/orders/utils/payment-labels.ts'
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
const SECTION = 'space-y-3 border-t border-neutral-200 py-6'
const TITLE = 'text-xl font-bold'

export interface ShippingOption {
  method: ShippingMethod
  fee: number
  minDays: number
  maxDays: number
}

interface PlaceOrderFormProps {
  /** Nút "Đặt hàng" nằm ở khung tóm tắt, gửi form này qua thuộc tính `form`. */
  id: string
  shippingOptions: ShippingOption[]
  shipping: ShippingMethod
  onShippingChange: (method: ShippingMethod) => void
  onSubmit: (choice: { note: string; paymentMethod: PaymentMethod }) => void
}

/** Vận chuyển, cách trả tiền và ghi chú của trang thanh toán (WEB-10, WEB-22, FR-ORD-12). */
export function PlaceOrderForm(props: PlaceOrderFormProps) {
  const handle = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const paymentMethod = readText(data, 'paymentMethod') === 'ONLINE' ? 'ONLINE' : 'COD'
    props.onSubmit({ note: readText(data, 'note'), paymentMethod })
  }
  return (
    <form id={props.id} onSubmit={handle}>
      {props.shippingOptions.length > 0 && (
        <fieldset className={SECTION}>
          <legend className="sr-only">Vận chuyển</legend>
          <h2 aria-hidden="true" className={TITLE}>
            Vận chuyển
          </h2>
          {props.shippingOptions.map((option) => (
            <Option
              key={option.method}
              name="shippingMethod"
              value={option.method}
              checked={option.method === props.shipping}
              onChange={() => props.onShippingChange(option.method)}
              label={`${SHIPPING_LABELS[option.method]} · ${option.fee === 0 ? 'Miễn phí' : formatVnd(option.fee)}`}
              hint={`${option.minDays}–${option.maxDays} ngày làm việc`}
            />
          ))}
        </fieldset>
      )}
      <fieldset className={SECTION}>
        <legend className="sr-only">Phương thức thanh toán</legend>
        <h2 aria-hidden="true" className={TITLE}>
          Thanh toán bằng
        </h2>
        {METHODS.map((method) => (
          <Option
            key={method}
            name="paymentMethod"
            value={method}
            defaultChecked={method === 'COD'}
            label={PAYMENT_METHOD_LABELS[method]}
            hint={HINTS[method]}
          />
        ))}
      </fieldset>
      <div className="border-t border-neutral-200 pt-6">
        <Textarea
          label="Ghi chú cho đơn hàng (không bắt buộc)"
          name="note"
          maxLength={NOTE_MAX}
          rows={3}
        />
      </div>
    </form>
  )
}

type OptionProps = Omit<Parameters<typeof ChoiceCard>[0], 'children'> & {
  label: string
  hint: string
}

/** Cả thẻ bấm được; tên của ô chọn chỉ là tên lựa chọn, câu giải thích gắn bằng `describedby`. */
function Option({ label, hint, ...input }: OptionProps) {
  const id = useId()
  return (
    <ChoiceCard {...input} aria-labelledby={`${id}-name`} aria-describedby={`${id}-hint`}>
      <span>
        <span id={`${id}-name`} className="block font-medium">
          {label}
        </span>
        <span id={`${id}-hint`} className="block text-sm text-neutral-500">
          {hint}
        </span>
      </span>
    </ChoiceCard>
  )
}
