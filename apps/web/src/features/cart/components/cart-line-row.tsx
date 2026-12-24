import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { MAX_LINE_QUANTITY, type CartLine } from '@/features/cart/api/cart-api.ts'
import { useCartMutations } from '@/features/cart/api/use-cart.ts'
import { cartErrorMessage } from '@/features/cart/utils/cart-errors.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

// Ô số lượng và nút xoá cao 44 px, đủ cho ngón tay
const CONTROL =
  'h-11 rounded-full border border-neutral-300 bg-white hover:border-ink disabled:cursor-not-allowed disabled:text-neutral-400'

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
          {formatVnd(line.unitPrice)} mỗi sản phẩm
          {line.originalPrice !== null && (
            <s className="ml-2">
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
          {orderable && (
            <label>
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
                className={`${CONTROL} px-4`}
              >
                {quantityOptions(line).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setError(null)
              remove.mutate(line.skuId, { onError })
            }}
            aria-label={`Xoá ${label}`}
            className={`${CONTROL} grid w-11 place-items-center`}
          >
            <Icon name="trash" className="size-5" />
          </button>
        </div>
      </div>
    </li>
  )
}
