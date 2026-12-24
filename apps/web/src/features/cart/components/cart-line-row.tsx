import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'
import { useCartMutations } from '@/features/cart/api/use-cart.ts'
import { cartErrorMessage } from '@/features/cart/utils/cart-errors.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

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

/** 1 tới số còn đặt được (≤ 5); số đang chọn vượt quá thì vẫn giữ trong danh sách để hiện đúng. */
function quantityOptions(line: CartLine): number[] {
  const limit = Math.max(1, Math.min(MAX_LINE_QUANTITY, line.maxQuantity))
  const options = Array.from({ length: limit }, (_, i) => i + 1)
  return line.quantity > limit ? [...options, line.quantity] : options
}

export function CartLineRow({ line }: { line: CartLine }) {
  const { setQuantity, remove } = useCartMutations()
  const [error, setError] = useState<string | null>(null)
  const label = `${line.productName} ${line.colorwayName}, size ${line.size}`
  const orderable = line.issue === null || line.issue === 'INSUFFICIENT_STOCK'
  const busy = setQuantity.isPending || remove.isPending
  const onError = (caught: unknown) => setError(cartErrorMessage(caught))
  const warning = issueText(line)

  return (
    <li className="flex gap-4 border-b border-neutral-200 py-4">
      {line.image ? (
        <img src={line.image.url} alt={line.image.alt} className="size-24 object-cover" />
      ) : (
        <div className="size-24 bg-neutral-100" aria-hidden="true" />
      )}
      <div className="flex-1 space-y-1">
        <Link
          to={productDetailPath(line.productSlug, line.styleCode)}
          className="font-medium hover:underline"
        >
          {line.productName}
        </Link>
        <p className="text-sm text-neutral-600">
          {line.colorwayName} · Size {line.size}
        </p>
        <p className="text-sm">
          {formatVnd(line.unitPrice)}
          {line.originalPrice !== null && (
            <s className="ml-2 text-neutral-500">
              <span className="sr-only">Giá gốc </span>
              {formatVnd(line.originalPrice)}
            </s>
          )}
        </p>
        {warning && <p className="text-sm text-amber-700">{warning}</p>}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex items-center gap-4 pt-1">
          {orderable && (
            <label className="text-sm">
              <span className="sr-only">Số lượng {label}</span>
              <select
                value={line.quantity}
                disabled={busy}
                onChange={(event) => {
                  setError(null)
                  setQuantity.mutate(
                    { skuId: line.skuId, quantity: Number(event.target.value) },
                    { onError },
                  )
                }}
                className="rounded border border-neutral-300 px-2 py-1"
              >
                {quantityOptions(line).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button
            variant="link"
            disabled={busy}
            onClick={() => {
              setError(null)
              remove.mutate(line.skuId, { onError })
            }}
            aria-label={`Xoá ${label}`}
          >
            Xoá
          </Button>
        </div>
      </div>
      <p className="font-medium">
        <span className="sr-only">Thành tiền </span>
        {formatVnd(line.lineTotal)}
      </p>
    </li>
  )
}
