import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'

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
      <IconButton
        label={removing ? `Xoá ${label}` : `Bớt ${label}`}
        disabled={busy}
        // Đang vượt số còn đặt được thì một lần bấm về đúng số đó
        onClick={removing ? onRemove : () => onChange(Math.min(line.quantity - 1, max))}
      >
        <Icon name={removing ? 'trash' : 'minus'} className="size-5" />
      </IconButton>
      {orderable && (
        <>
          <p className="min-w-6 text-center font-medium" aria-live="polite">
            <span className="sr-only">Số lượng </span>
            {line.quantity}
          </p>
          <IconButton
            label={`Thêm ${label}`}
            disabled={busy || line.quantity >= max}
            onClick={() => onChange(line.quantity + 1)}
          >
            <Icon name="plus" className="size-5" />
          </IconButton>
        </>
      )}
    </div>
  )
}
