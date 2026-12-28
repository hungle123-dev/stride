import { Button } from '@/components/actions/button.tsx'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import type { useImageRows } from '@/features/admin/hooks/use-image-rows.ts'
import { ImageUpload } from './image-upload.tsx'

type Images = ReturnType<typeof useImageRows>

export function ImageListField({
  images,
  errors,
  sent,
  onChange,
  onBusy,
}: {
  images: Images
  /** Các dòng của lần gửi vừa rồi, đúng thứ tự: lỗi đi theo dòng dù dòng đã đổi chỗ */
  sent: Images['rows']
  onChange: () => void
  onBusy: (busy: boolean) => void
  errors: Partial<Record<string, string>>
}) {
  return (
    <fieldset
      className="space-y-2"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('button')) onChange()
      }}
    >
      <legend className="text-sm font-medium">Ảnh (ảnh đầu tiên hiện ở danh sách)</legend>
      <ol className="space-y-2">
        {images.rows.map((row, index) => (
          <ImageRow
            key={index}
            images={images}
            index={index}
            error={
              errors[`images.${sent.indexOf(row)}.url`] ?? errors[`images.${sent.indexOf(row)}.alt`]
            }
          />
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={images.add}>
          Thêm ảnh
        </Button>
        <ImageUpload
          onBusy={onBusy}
          onUploaded={(url) => {
            images.addUrl(url)
            onChange()
          }}
        />
      </div>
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
        <TextInput
          look="inline"
          aria-label={`URL ảnh ${n}`}
          value={row.url}
          onChange={(event) => update(index, { url: event.currentTarget.value })}
          placeholder="https://…"
          className="min-w-0 basis-full md:flex-1"
        />
        <TextInput
          look="inline"
          aria-label={`Mô tả ảnh ${n} (alt)`}
          value={row.alt}
          onChange={(event) => update(index, { alt: event.currentTarget.value })}
          placeholder="Mô tả ảnh"
          className="min-w-0 basis-full md:flex-1"
        />
        <IconButton
          size="sm"
          tone="outline"
          disabled={index === 0}
          onClick={() => move(index, -1)}
          label={`Đưa ảnh ${n} lên`}
        >
          ↑
        </IconButton>
        <IconButton
          size="sm"
          tone="outline"
          disabled={index === rows.length - 1}
          onClick={() => move(index, 1)}
          label={`Đưa ảnh ${n} xuống`}
        >
          ↓
        </IconButton>
        <IconButton
          size="sm"
          tone="outline"
          onClick={() => remove(index)}
          label={`Xoá ảnh ${n}`}
          className="text-danger"
        >
          ✕
        </IconButton>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </li>
  )
}
