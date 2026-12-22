import type { ProductDetail } from '../../api/products.ts'

type Colorway = ProductDetail['colorways'][number]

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
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Phối màu</legend>
      <div className="flex flex-wrap gap-2">
        {colorways.map((colorway) => (
          <label
            key={colorway.styleCode}
            className="cursor-pointer border-2 border-transparent has-checked:border-neutral-900 has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name="colorway"
              value={colorway.styleCode}
              checked={colorway.styleCode === selected}
              onChange={() => onSelect(colorway.styleCode)}
              className="sr-only"
            />
            {colorway.images[0] ? (
              <img src={colorway.images[0].url} alt="" className="size-16 object-cover" />
            ) : (
              <span className="block size-16 bg-neutral-100" aria-hidden="true" />
            )}
            <span className="sr-only">{colorway.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
