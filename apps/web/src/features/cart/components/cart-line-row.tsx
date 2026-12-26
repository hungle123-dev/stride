import { useState } from 'react'
import { Link } from 'react-router'
import type { CartLine } from '@/features/cart/api/cart-api.ts'
import { useCartMutations } from '@/features/cart/api/use-cart.ts'
import { cartErrorMessage } from '@/features/cart/utils/cart-errors.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { QuantityStepper } from './quantity-stepper.tsx'

interface CartLineRowProps {
  line: CartLine
  /** Trong ngăn kéo: ảnh nhỏ, không có nút lưu. */
  compact?: boolean
}

export function CartLineRow({ line, compact = false }: CartLineRowProps) {
  const { setQuantity, remove } = useCartMutations()
  const [error, setError] = useState<string | null>(null)
  const label = `${line.productName} ${line.colorwayName}, ${sizeLabel(line.size, 'size ')}`
  const busy = setQuantity.isPending || remove.isPending
  const onError = (caught: unknown) => setError(cartErrorMessage(caught))
  const warning = issueText(line)

  return (
    <li className="flex gap-4 border-b border-neutral-200 py-5">
      <LineImage image={line.image} compact={compact} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <LineInfo line={line} />
        {warning && <p className="text-sm text-danger">{warning}</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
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
          {!compact && (
            <FavoriteButton slug={line.productSlug} productName={line.productName} look="text" />
          )}
        </div>
      </div>
    </li>
  )
}

/** Cảnh báo của một dòng (FR-CART-04); null là dòng đặt được. */
function issueText(line: CartLine): string | null {
  switch (line.issue) {
    case 'UNAVAILABLE':
      return 'Sản phẩm đã ngừng bán. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'DROP_ONLY':
      return 'Chỉ bán theo đợt mở bán. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'OUT_OF_STOCK':
      return 'Size này đã hết hàng. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'INSUFFICIENT_STOCK':
      return `Chỉ còn đặt được ${line.maxQuantity}. Hãy giảm số lượng.`
    default:
      return null
  }
}

function LineImage({ image, compact }: { image: CartLine['image']; compact: boolean }) {
  const size = compact ? 'size-19' : 'size-16 sm:size-22'
  const box = `${size} shrink-0 bg-neutral-100 object-cover`
  if (image === null) return <div aria-hidden="true" className={box} />
  return <img src={image.url} alt={image.alt} className={box} />
}

/** Tên, thành tiền, phối màu, size, đơn giá. */
function LineInfo({ line }: { line: CartLine }) {
  return (
    <>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        <Link
          to={productDetailPath(line.productSlug, line.styleCode)}
          className="font-bold hover:text-neutral-500"
        >
          {line.productName}
        </Link>
        <p className="font-bold whitespace-nowrap">
          <span className="sr-only">Thành tiền </span>
          {formatVnd(line.lineTotal)}
        </p>
      </div>
      <p className="text-sm text-neutral-500">
        {line.colorwayName} · {sizeLabel(line.size, 'Size ')}
      </p>
      {line.originalPrice !== null && (
        <p className="text-sm text-neutral-500">
          {formatVnd(line.unitPrice)}{' '}
          <s className="ml-1">
            <span className="sr-only">Giá gốc </span>
            {formatVnd(line.originalPrice)}
          </s>
        </p>
      )}
    </>
  )
}
