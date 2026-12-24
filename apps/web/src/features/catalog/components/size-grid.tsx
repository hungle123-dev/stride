import { useEffect, useRef } from 'react'
import type { SizeOption } from '@/features/catalog/api/products-api.ts'
import { hasSizeGuide, isShoeSize, showSizeGuide } from '@/features/catalog/utils/size-guide.ts'

interface SizeGridProps {
  sizes: SizeOption[]
  selected: string | null
  onSelect: (skuId: string) => void
  /** Khách vừa bấm "Thêm vào giỏ" mà chưa chọn size. */
  missing: boolean
}

/** Lưới size (FR-CAT-07). Size hết hàng bị vô hiệu hoá; sắp hết thì ghi chú, không lộ số tồn. */
export function SizeGrid({ sizes, selected, onSelect, missing }: SizeGridProps) {
  const grid = useRef<HTMLDivElement>(null)
  // Đưa khách tới đúng chỗ phải chọn; cuộn vào giữa vì mép dưới màn hẹp là thanh mua hàng
  useEffect(() => {
    if (!missing) return
    grid.current?.scrollIntoView?.({ block: 'center' })
    grid.current?.querySelector<HTMLElement>('input:enabled')?.focus({ preventScroll: true })
  }, [missing])
  const chosen = sizes.find((size) => size.skuId === selected)
  const labels = sizes.map((size) => size.size)
  return (
    <fieldset className="relative">
      <legend className="mb-3 font-medium">Chọn size{labels.some(isShoeSize) && ' (EU)'}</legend>
      {hasSizeGuide(labels) && (
        <button
          type="button"
          onClick={showSizeGuide}
          className="absolute -top-9 right-0 font-medium text-neutral-500 underline-offset-4 hover:text-ink hover:underline max-lg:text-sm max-lg:underline"
        >
          Hướng dẫn chọn size
        </button>
      )}
      <div
        ref={grid}
        className={`grid grid-cols-3 gap-2 rounded ${missing ? 'outline-[1.5px] outline-offset-4 outline-danger' : ''}`}
      >
        {sizes.map((size) => (
          <SizeBox
            key={size.skuId}
            size={size}
            checked={size.skuId === selected}
            onSelect={onSelect}
          />
        ))}
      </div>
      {missing && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          Hãy chọn size trước khi thêm vào giỏ.
        </p>
      )}
      <p className="text-sm font-medium text-accent not-empty:mt-3" aria-live="polite">
        {chosen?.stockStatus === 'LOW_STOCK' && `Size ${chosen.size} sắp hết hàng`}
      </p>
    </fieldset>
  )
}

interface SizeBoxProps {
  size: SizeOption
  checked: boolean
  onSelect: (skuId: string) => void
}

function SizeBox({ size, checked, onSelect }: SizeBoxProps) {
  const soldOut = size.stockStatus === 'OUT_OF_STOCK'
  return (
    <label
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
        checked={checked}
        onChange={() => onSelect(size.skuId)}
        className="sr-only"
      />
      {size.size}
      {soldOut && <span className="sr-only"> (hết hàng)</span>}
    </label>
  )
}
