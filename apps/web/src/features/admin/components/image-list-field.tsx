import { Button } from '@/components/actions/button.tsx'
import { INLINE_FIELD_CLASS } from '@/components/forms/field-class.ts'
import type { useImageRows } from '@/features/admin/hooks/use-image-rows.ts'

const ROUND =
  'grid size-9 place-items-center rounded-full border border-neutral-300 hover:border-ink disabled:opacity-30'

type Images = ReturnType<typeof useImageRows>

export function ImageListField({
  images,
  errors,
}: {
  images: Images
  errors: Partial<Record<string, string>>
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Ảnh (ảnh đầu tiên hiện ở danh sách)</legend>
      <ol className="space-y-2">
        {images.rows.map((_, index) => (
          <ImageRow
            key={index}
            images={images}
            index={index}
            error={errors[`images.${index}.url`] ?? errors[`images.${index}.alt`]}
          />
        ))}
      </ol>
      <Button variant="secondary" size="sm" onClick={images.add}>
        Thêm ảnh
      </Button>
    </fieldset>
  )
}

interface ImageRowProps {
  images: Images
  index: number
  error: string | undefined
}

function ImageRow({ images, index, error }: ImageRowProps) {
  const { rows, update, move, remove } = images
  const row = rows[index]
  if (row === undefined) return null
  const n = index + 1
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label={`URL ảnh ${n}`}
          value={row.url}
          onChange={(event) => update(index, { url: event.currentTarget.value })}
          placeholder="https://…"
          className={`${INLINE_FIELD_CLASS} min-w-0 flex-1`}
        />
        <input
          aria-label={`Mô tả ảnh ${n} (alt)`}
          value={row.alt}
          onChange={(event) => update(index, { alt: event.currentTarget.value })}
          placeholder="Mô tả ảnh"
          className={`${INLINE_FIELD_CLASS} min-w-0 flex-1`}
        />
        <button
          type="button"
          disabled={index === 0}
          onClick={() => move(index, -1)}
          aria-label={`Đưa ảnh ${n} lên`}
          className={ROUND}
        >
          ↑
        </button>
        <button
          type="button"
          disabled={index === rows.length - 1}
          onClick={() => move(index, 1)}
          aria-label={`Đưa ảnh ${n} xuống`}
          className={ROUND}
        >
          ↓
        </button>
        <button
          type="button"
          onClick={() => remove(index)}
          aria-label={`Xoá ảnh ${n}`}
          className={`${ROUND} text-danger`}
        >
          ✕
        </button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </li>
  )
}
