import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Swatch } from '@/components/display/swatch.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminColorway, ColorwayInput } from '@/features/admin/api/admin-products-api.ts'
import { useImageRows } from '@/features/admin/hooks/use-image-rows.ts'
import { useVersionedSave } from '@/features/admin/hooks/use-versioned-save.ts'
import { SAVED } from '@/features/admin/utils/saved-notice.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { useUnsaved } from '@/hooks/use-unsaved.ts'
import { readText } from '@/utils/form-data.ts'
import { COLOR_LABELS } from '@/utils/labels.ts'
import { parseInteger } from '@/utils/parse-integer.ts'
import { ImageListField } from './image-list-field.tsx'

/** Form tạo và sửa phối màu (WEB-15): giá theo BR-02, ảnh có alt, thứ tự ảnh theo danh sách. */
export function ColorwayForm({
  initial,
  submitLabel,
  onSave,
  onDirty,
}: {
  initial?: AdminColorway
  onDirty: (dirty: boolean) => void
  submitLabel: string
  onSave: (input: ColorwayInput) => Promise<unknown>
}) {
  const [changed, setChanged] = useState(false)
  const [uploading, setUploading] = useState(false)
  const save = useVersionedSave(initial?.version, onSave)
  const images = useImageRows(initial?.images ?? [])
  // Lỗi của API đánh số theo các dòng đã gửi, không theo dòng trên màn hình
  const [sent, setSent] = useState<typeof images.rows>([])
  const { formRef, errors, saving, saved, submit } = useFormSubmit(save)
  const failed = errors.form !== undefined || Object.keys(errors.fields).length > 0
  const dirty = changed || (failed && !saving)
  useUnsaved(dirty)
  useEffect(() => onDirty(dirty), [dirty, onDirty])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setChanged(false)
    setSent(images.filled)
    void submit(readInput(event.currentTarget, images.filled, initial?.colors ?? []))
  }

  return (
    <form
      onChange={() => setChanged(true)}
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="space-y-4"
    >
      <FormAlert message={errors.form} />
      <ColorwayFields initial={initial} errors={errors.fields} />
      <ColorPills chosen={initial?.colors ?? []} error={errors.fields['colors']} />
      <ImageListField
        images={images}
        errors={errors.fields}
        sent={sent}
        onChange={() => setChanged(true)}
        onBusy={setUploading}
      />
      <Checkbox name="isActive" look="small" defaultChecked={initial?.isActive ?? true}>
        Đang bán (bỏ chọn để ẩn phối màu này)
      </Checkbox>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={saving || uploading}>
          {saving ? 'Đang lưu…' : submitLabel}
        </Button>
        <NoticeText notice={saved && !changed ? SAVED : null} />
      </div>
    </form>
  )
}

function readInput(
  form: HTMLFormElement,
  images: ColorwayInput['images'],
  saved: string[],
): ColorwayInput {
  const data = new FormData(form)
  // Ô tích xếp theo danh mục màu; giữ thứ tự đang lưu, vì màu đầu là ô màu đại diện
  const picked = data.getAll('colors').map(String)
  const colors = [
    ...saved.filter((color) => picked.includes(color)),
    ...picked.filter((color) => !saved.includes(color)),
  ]
  const salePrice = readText(data, 'salePrice')
  return {
    styleCode: readText(data, 'styleCode'),
    name: readText(data, 'name'),
    colors,
    price: parseInteger(readText(data, 'price')),
    salePrice: salePrice === '' ? null : parseInteger(salePrice),
    isActive: data.get('isActive') === 'on',
    images,
  }
}

function ColorwayFields({ initial, errors }: ColorwayFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField
        name="styleCode"
        label="Mã phối màu"
        defaultValue={initial?.styleCode}
        error={errors['styleCode']}
      />
      <TextField
        name="name"
        label="Tên phối màu"
        defaultValue={initial?.name}
        error={errors['name']}
      />
      <TextField
        name="price"
        label="Giá gốc (VND)"
        type="text"
        inputMode="numeric"
        defaultValue={initial?.price}
        error={errors['price']}
      />
      <TextField
        name="salePrice"
        label="Giá sale (VND)"
        type="text"
        inputMode="numeric"
        hint="Để trống nếu không giảm giá; phải nhỏ hơn giá gốc"
        defaultValue={initial?.salePrice ?? ''}
        error={errors['salePrice']}
      />
    </div>
  )
}

function ColorPills({ chosen, error }: { chosen: string[]; error: string | undefined }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Nhóm màu (1–3), dùng cho bộ lọc Màu</legend>
      <div className="flex flex-wrap gap-2 text-sm">
        {Object.entries(COLOR_LABELS).map(([value, label]) => (
          <Checkbox
            key={value}
            look="pill"
            name="colors"
            value={value}
            defaultChecked={chosen.includes(value)}
          >
            <Swatch color={value} className="size-3.5 rounded-full" />
            {label}
          </Checkbox>
        ))}
      </div>
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </fieldset>
  )
}

interface ColorwayFieldsProps {
  initial: AdminColorway | undefined
  errors: Partial<Record<string, string>>
}
