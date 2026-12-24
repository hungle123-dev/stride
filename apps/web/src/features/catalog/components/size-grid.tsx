import type { SizeOption } from '@/features/catalog/api/products-api.ts'

/** Lưới size (FR-CAT-07). Size hết hàng bị vô hiệu hoá; sắp hết thì ghi chú, không lộ số tồn. */
export function SizeGrid({
  sizes,
  selected,
  onSelect,
}: {
  sizes: SizeOption[]
  selected: string | null
  onSelect: (skuId: string) => void
}) {
  const chosen = sizes.find((size) => size.skuId === selected)
  return (
    <fieldset>
      <legend className="mb-3 font-medium">Chọn size</legend>
      <div className="grid grid-cols-3 gap-2">
        {sizes.map((size) => {
          const soldOut = size.stockStatus === 'OUT_OF_STOCK'
          return (
            <label
              key={size.skuId}
              className={`grid h-12 place-items-center rounded border has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-focus ${
                soldOut
                  ? 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400'
                  : 'cursor-pointer border-neutral-200 hover:border-ink'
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
      <p className="mt-3 min-h-5 text-sm font-medium text-accent" aria-live="polite">
        {chosen?.stockStatus === 'LOW_STOCK' && `Size ${chosen.size} sắp hết hàng`}
      </p>
    </fieldset>
  )
}
