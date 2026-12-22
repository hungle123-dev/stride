import type { ProductDetail } from '../../api/products.ts'

type Size = ProductDetail['colorways'][number]['sizes'][number]

/** Lưới size (FR-CAT-07). Size hết hàng bị vô hiệu hoá; sắp hết thì ghi chú, không lộ số tồn. */
export function SizeGrid({
  sizes,
  selected,
  onSelect,
}: {
  sizes: Size[]
  selected: string | null
  onSelect: (skuId: string) => void
}) {
  const chosen = sizes.find((size) => size.skuId === selected)
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Chọn size</legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {sizes.map((size) => {
          const soldOut = size.stockStatus === 'OUT_OF_STOCK'
          return (
            <label
              key={size.skuId}
              className={`border py-3 text-center text-sm has-checked:border-neutral-900 has-checked:bg-neutral-900 has-checked:text-white has-focus-visible:outline-2 ${
                soldOut
                  ? 'cursor-not-allowed border-neutral-200 text-neutral-400 line-through'
                  : 'cursor-pointer border-neutral-300'
              }`}
            >
              <input
                type="radio"
                name="size"
                value={size.skuId}
                disabled={soldOut}
                checked={size.skuId === selected}
                onChange={() => onSelect(size.skuId)}
                className="sr-only"
              />
              {size.size}
              {soldOut && <span className="sr-only"> (hết hàng)</span>}
            </label>
          )
        })}
      </div>
      <p className="mt-2 min-h-5 text-sm text-amber-700" aria-live="polite">
        {chosen?.stockStatus === 'LOW_STOCK' && `Size ${chosen.size} sắp hết hàng`}
      </p>
    </fieldset>
  )
}
