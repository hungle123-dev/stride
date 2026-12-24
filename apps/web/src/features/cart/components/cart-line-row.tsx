import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'
import { useCartMutations } from '@/features/cart/api/use-cart.ts'
import { cartErrorMessage } from '@/features/cart/utils/cart-errors.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

// Nút cao 44 px, đủ cho ngón tay
const STEP =
  'grid size-11 place-items-center rounded-full hover:bg-neutral-200 disabled:cursor-not-allowed disabled:text-neutral-400'

/** Cảnh báo của một dòng (FR-CART-04); null là dòng đặt được. */
function issueText(line: CartLine): string | null {
  switch (line.issue) {
    case 'UNAVAILABLE':
      return 'Sản phẩm đã ngừng bán. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'OUT_OF_STOCK':
      return 'Size này đã hết hàng. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'INSUFFICIENT_STOCK':
      return `Chỉ còn đặt được ${line.maxQuantity}. Hãy giảm số lượng.`
    default:
      return null
  }
}

interface QuantityProps {
  line: CartLine
  label: string
  busy: boolean
  onChange: (quantity: number) => void
  onRemove: () => void
}

/** Bớt, số lượng, thêm; còn 1 (hay không đặt được nữa) thì nút bớt thành nút xoá, như mock. */
function QuantityStepper({ line, label, busy, onChange, onRemove }: QuantityProps) {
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

export function CartLineRow({ line }: { line: CartLine }) {
  const { setQuantity, remove } = useCartMutations()
  const [error, setError] = useState<string | null>(null)
  const label = `${line.productName} ${line.colorwayName}, size ${line.size}`
  const busy = setQuantity.isPending || remove.isPending
  const onError = (caught: unknown) => setError(cartErrorMessage(caught))
  const warning = issueText(line)

  return (
    <li className="flex gap-4 border-b border-neutral-200 py-6 md:gap-6">
      {line.image ? (
        <img
          src={line.image.url}
          alt={line.image.alt}
          className="size-24 shrink-0 rounded-lg bg-neutral-100 object-cover md:size-41"
        />
      ) : (
        <div className="size-24 shrink-0 rounded-lg bg-neutral-100 md:size-41" aria-hidden="true" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex justify-between gap-4">
          <Link
            to={productDetailPath(line.productSlug, line.styleCode)}
            className="font-medium hover:text-neutral-500"
          >
            {line.productName}
          </Link>
          <p className="font-medium whitespace-nowrap">
            <span className="sr-only">Thành tiền </span>
            {formatVnd(line.lineTotal)}
          </p>
        </div>
        <p className="text-neutral-500">
          {line.colorwayName} · Size {line.size}
        </p>
        <p className="text-sm text-neutral-500">
          {formatVnd(line.unitPrice)} mỗi sản phẩm{' '}
          {line.originalPrice !== null && (
            <s className="ml-1">
              <span className="sr-only">Giá gốc </span>
              {formatVnd(line.originalPrice)}
            </s>
          )}
        </p>
        {warning && <p className="text-sm text-danger">{warning}</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3 pt-3">
          <QuantityStepper
            line={line}
            label={label}
            busy={busy}
            onChange={(quantity) => {
              setError(null)
              setQuantity.mutate({ skuId: line.skuId, quantity }, { onError })
            }}
            onRemove={() => {
              setError(null)
              remove.mutate(line.skuId, { onError })
            }}
          />
          <FavoriteButton slug={line.productSlug} productName={line.productName} look="outline" />
        </div>
      </div>
    </li>
  )
}
