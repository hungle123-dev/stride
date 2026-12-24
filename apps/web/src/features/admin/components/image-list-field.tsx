import { Button } from '@/components/ui/button.tsx'
import { INLINE_FIELD_CLASS } from '@/components/ui/field-class.ts'
import type { useImageRows } from '@/features/admin/hooks/use-image-rows.ts'

const ROUND =
  'grid size-9 place-items-center rounded-full border border-neutral-300 hover:border-ink disabled:opacity-30'

export function ImageListField({
  images,
  errors,
}: {
  images: ReturnType<typeof useImageRows>
  errors: Partial<Record<string, string>>
}) {
  const { rows, update, move, remove, add } = images
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Ảnh (ảnh đầu tiên hiện ở danh sách)</legend>
      <ol className="space-y-2">
        {rows.map((row, index) => {
          const n = index + 1
          const error = errors[`images.${index}.url`] ?? errors[`images.${index}.alt`]
          return (
            <li key={index} className="space-y-1">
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
        })}
      </ol>
      <Button variant="secondary" size="sm" onClick={add}>
        Thêm ảnh
      </Button>
    </fieldset>
  )
}
