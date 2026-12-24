import { Icon } from '@/components/display/icon.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'

// Nút cao 44 px, đủ cho ngón tay
const STEP =
  'grid size-11 place-items-center rounded-full hover:bg-neutral-200 disabled:cursor-not-allowed disabled:text-neutral-400'

interface QuantityProps {
  line: CartLine
  label: string
  busy: boolean
  onChange: (quantity: number) => void
  onRemove: () => void
}

/** Bớt, số lượng, thêm; còn 1 (hay không đặt được nữa) thì nút bớt thành nút xoá, như mock. */
export function QuantityStepper({ line, label, busy, onChange, onRemove }: QuantityProps) {
  const orderable = line.issue === null || line.issue === 'INSUFFICIENT_STOCK'
  const max = Math.min(MAX_LINE_QUANTITY, line.maxQuantity)
  const removing = !orderable || line.quantity <= 1
  return (
    <div className="flex items-center rounded-full border border-neutral-300">
      <button
        type="button"
        disabled={busy}
        aria-label={removing ? `Xoá ${label}` : `Bớt ${label}`}
        // Đang vượt số còn đặt được thì một lần bấm về đúng số đó
        onClick={removing ? onRemove : () => onChange(Math.min(line.quantity - 1, max))}
        className={STEP}
      >
        <Icon name={removing ? 'trash' : 'minus'} className="size-5" />
      </button>
      {orderable && (
        <>
          <p className="min-w-6 text-center font-medium" aria-live="polite">
            <span className="sr-only">Số lượng </span>
            {line.quantity}
          </p>
          <button
            type="button"
            disabled={busy || line.quantity >= max}
            aria-label={`Thêm ${label}`}
            onClick={() => onChange(line.quantity + 1)}
            className={STEP}
          >
            <Icon name="plus" className="size-5" />
          </button>
        </>
      )}
    </div>
  )
}
