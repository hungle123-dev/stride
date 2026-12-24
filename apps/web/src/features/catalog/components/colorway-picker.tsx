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
          <label
            key={colorway.styleCode}
            className="cursor-pointer overflow-hidden rounded border-[1.5px] border-transparent hover:border-neutral-300 has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-focus"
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
              <img
                src={colorway.images[0].url}
                alt=""
                className="size-17.5 bg-neutral-100 object-cover"
              />
            ) : (
              <span className="block size-17.5 bg-neutral-100" aria-hidden="true" />
            )}
            <span className="sr-only">{colorway.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
