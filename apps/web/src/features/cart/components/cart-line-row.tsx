import { useState } from 'react'
import { Link } from 'react-router'
import type { CartLine } from '@/features/cart/api/cart-api.ts'
import { useShoppingCartMutations } from '@/features/cart/api/use-shopping-cart.ts'
import { cartErrorMessage } from '@/features/cart/utils/cart-errors.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { toast } from '@/lib/toast.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { QuantityStepper } from './quantity-stepper.tsx'

export function CartLineRow({ line }: { line: CartLine }) {
  const { setQuantity, remove } = useShoppingCartMutations()
  const [error, setError] = useState<string | null>(null)
  const label = `${line.productName} ${line.colorwayName}, size ${line.size}`
  const busy = setQuantity.isPending || remove.isPending
  const onError = (caught: unknown) => setError(cartErrorMessage(caught))
  const warning = issueText(line)
  const undoRemove = () =>
    setQuantity
      .mutateAsync({ skuId: line.skuId, quantity: line.quantity })
      .catch((caught: unknown) => toast(cartErrorMessage(caught), { tone: 'error' }))
  // mutateAsync chứ không phải onSuccess của mutate: bỏ xong thì dòng này không còn trên trang nữa
  const removeLine = async () => {
    try {
      await remove.mutateAsync(line.skuId)
    } catch (caught) {
      return onError(caught)
    }
    toast(`Đã bỏ ${line.productName} khỏi giỏ`, {
      actions: [{ label: 'Hoàn tác', onClick: () => void undoRemove() }],
    })
  }

  return (
    <li className="flex gap-4 border-b border-neutral-200 py-6 md:gap-6">
      <LineImage image={line.image} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <LineInfo line={line} />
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
              void removeLine()
            }}
          />
          <FavoriteButton slug={line.productSlug} productName={line.productName} look="outline" />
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
    case 'OUT_OF_STOCK':
      return 'Size này đã hết hàng. Hãy bỏ khỏi giỏ để thanh toán.'
    case 'INSUFFICIENT_STOCK':
      return `Chỉ còn đặt được ${line.maxQuantity}. Hãy giảm số lượng.`
    default:
      return null
  }
}

function LineImage({ image }: { image: CartLine['image'] }) {
  const box = 'size-24 shrink-0 rounded-lg bg-neutral-100 object-cover md:size-41'
  if (image === null) return <div aria-hidden="true" className={box} />
  return <img src={image.url} alt={image.alt} className={box} />
}

/** Tên, thành tiền, phối màu, size, đơn giá. */
function LineInfo({ line }: { line: CartLine }) {
  return (
    <>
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
    </>
  )
}
