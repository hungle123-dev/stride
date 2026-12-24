import { ChoiceTile } from '@/components/forms/choice-tile.tsx'
import type { Colorway } from '@/features/catalog/api/products-api.ts'

/** Chọn phối màu bằng nhóm radio thật: phím mũi tên đổi lựa chọn, trình đọc màn hình đọc tên màu. */
export function ColorwayPicker({
  colorways,
  selected,
  onSelect,
}: {
  colorways: Colorway[]
  selected: string
  onSelect: (styleCode: string) => void
}) {
  const current = colorways.find((colorway) => colorway.styleCode === selected)
  return (
    <fieldset aria-label="Phối màu">
      <p className="mb-3">
        <span className="font-medium">Màu:</span> {current?.name}
      </p>
      <div className="flex flex-wrap gap-2">
        {colorways.map((colorway) => (
          <ChoiceTile
            key={colorway.styleCode}
            type="radio"
            look="thumb"
            name="colorway"
            value={colorway.styleCode}
            checked={colorway.styleCode === selected}
            onChange={() => onSelect(colorway.styleCode)}
          >
            {colorway.images[0] ? (
              <img
                src={colorway.images[0].url}
                alt=""
                className="size-17.5 bg-neutral-100 object-cover"
              />
            ) : (
              <span className="block size-17.5 bg-neutral-100" aria-hidden="true" />
            )}
            <span className="sr-only">{colorway.name}</span>
          </ChoiceTile>
        ))}
      </div>
    </fieldset>
  )
}
