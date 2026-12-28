import { IconButton } from '@/components/actions/icon-button.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'

interface QuantityProps {
  line: CartLine
  label: string
  busy: boolean
  onChange: (quantity: number) => void
  onRemove: () => void
}

/** Bớt, số lượng, thêm và nút xoá; dòng không đặt được nữa thì chỉ còn nút xoá. */
export function QuantityStepper({ line, label, busy, onChange, onRemove }: QuantityProps) {
  const orderable = line.issue === null || line.issue === 'INSUFFICIENT_STOCK'
  const max = Math.min(MAX_LINE_QUANTITY, line.maxQuantity)
  // `aria-disabled` chứ không `disabled`: nút đang focus mà bị khoá thì focus rơi về đầu trang
  const less = !busy && line.quantity > 1
  const more = !busy && line.quantity < max
  return (
    <div className="flex items-center gap-4">
      {orderable && (
        <div className="flex items-center rounded-full border border-neutral-200">
          <IconButton
            label={`Bớt ${label}`}
            aria-disabled={!less}
            // Đang vượt số còn đặt được thì một lần bấm về đúng số đó
            onClick={() => less && onChange(Math.min(line.quantity - 1, max))}
          >
            <Icon name="minus" className="size-4" />
          </IconButton>
          <p className="min-w-6 text-center text-sm font-medium" aria-live="polite">
            <span className="sr-only">Số lượng </span>
            {line.quantity}
          </p>
          <IconButton
            label={`Thêm ${label}`}
            aria-disabled={!more}
            onClick={() => more && onChange(line.quantity + 1)}
          >
            <Icon name="plus" className="size-4" />
          </IconButton>
        </div>
      )}
      <TextButton
        tone="muted"
        className="text-sm"
        aria-label={`Xoá ${label}`}
        disabled={busy}
        onClick={onRemove}
      >
        Xoá
      </TextButton>
    </div>
  )
}
