import { TextButton } from '@/components/actions/text-button.tsx'
import { ChoiceTile } from '@/components/forms/choice-tile.tsx'
import type { SizeOption } from '@/features/catalog/api/products-api.ts'
import { hasSizeGuide, isShoeSize, showSizeGuide } from '@/features/catalog/utils/size-guide.ts'
import { sizeLabel } from '@/utils/size-label.ts'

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
  const labels = sizes.map((size) => size.size)
  return (
    <fieldset className="relative">
      <legend className="mb-3 font-medium">Chọn size{labels.some(isShoeSize) && ' (EU)'}</legend>
      {hasSizeGuide(labels) && (
        <TextButton
          tone="muted"
          onClick={showSizeGuide}
          className="absolute -top-11 right-0 min-h-11 underline-offset-4 hover:underline max-lg:text-sm max-lg:underline"
        >
          Hướng dẫn chọn size
        </TextButton>
      )}
      <div className={sizes.length === 1 ? 'grid' : 'grid grid-cols-4 gap-2'}>
        {sizes.map((size) => {
          const soldOut = size.stockStatus === 'OUT_OF_STOCK'
          return (
            <ChoiceTile
              key={size.skuId}
              type="radio"
              look="box"
              name="size"
              value={size.skuId}
              disabled={soldOut}
              checked={size.skuId === selected}
              onChange={() => onSelect(size.skuId)}
            >
              {sizeLabel(size.size)}
              {soldOut && <span className="sr-only"> (hết hàng)</span>}
            </ChoiceTile>
          )
        })}
      </div>
      <p className="text-sm font-medium text-accent not-empty:mt-3" aria-live="polite">
        {chosen?.stockStatus === 'LOW_STOCK' && `${sizeLabel(chosen.size, 'Size ')} sắp hết hàng`}
      </p>
    </fieldset>
  )
}
