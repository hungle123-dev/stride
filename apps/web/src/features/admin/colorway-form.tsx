import { useState, type FormEvent } from 'react'
import type { AdminColorway, ColorwayInput } from './admin-products-api.ts'
import { ImageListField } from './image-list-field.tsx'
import { useImageRows } from './use-image-rows.ts'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '../../shared/form-errors.ts'
import { COLOR_LABELS } from '../../shared/labels.ts'
import { TextField } from '../../shared/ui/text-field.tsx'

function readInput(form: HTMLFormElement, images: ColorwayInput['images']): ColorwayInput {
  const data = new FormData(form)
  const text = (name: string) => String(data.get(name) ?? '').trim()
  return {
    styleCode: text('styleCode'),
    name: text('name'),
    colors: data.getAll('colors').map(String),
    // Ô số để trống gửi NaN cho API báo lỗi đúng ô, thay vì lặng lẽ thành 0
    price: Number(text('price') || Number.NaN),
    salePrice: text('salePrice') === '' ? null : Number(text('salePrice')),
    isActive: data.get('isActive') === 'on',
    images,
  }
}

/** Form tạo và sửa phối màu (WEB-15): giá theo BR-02, ảnh có alt, thứ tự ảnh theo danh sách. */
export function ColorwayForm({
  initial,
  submitLabel,
  onSave,
}: {
  initial?: AdminColorway
  submitLabel: string
  onSave: (input: ColorwayInput) => Promise<unknown>
}) {
  const images = useImageRows(initial?.images ?? [])
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const chosen = new Set(initial?.colors)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setSaved(false)
    try {
      await onSave(readInput(event.currentTarget, images.filled))
      setErrors(NO_ERRORS)
      setSaved(true)
    } catch (error) {
      setErrors(formErrorsFrom(error))
    } finally {
      setSaving(false)
    }
  }
  const field = (name: string) => errors.fields[name]

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      {errors.form && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {errors.form}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="styleCode"
          label="Mã style"
          defaultValue={initial?.styleCode}
          error={field('styleCode')}
        />
        <TextField
          name="name"
          label="Tên phối màu"
          defaultValue={initial?.name}
          error={field('name')}
        />
        <TextField
          name="price"
          label="Giá gốc (VND)"
          type="number"
          min={1}
          defaultValue={initial?.price}
          error={field('price')}
        />
        <TextField
          name="salePrice"
          label="Giá sale (VND)"
          type="number"
          min={1}
          hint="Để trống nếu không giảm giá; phải nhỏ hơn giá gốc"
          defaultValue={initial?.salePrice ?? ''}
          error={field('salePrice')}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Nhóm màu (1–3)</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {Object.entries(COLOR_LABELS).map(([value, label]) => (
            <label key={value} className="flex items-center gap-1">
              <input
                type="checkbox"
                name="colors"
                value={value}
                defaultChecked={chosen.has(value)}
              />
              {label}
            </label>
          ))}
        </div>
        {field('colors') && <p className="mt-1 text-sm text-red-700">{field('colors')}</p>}
      </fieldset>
      <ImageListField images={images} errors={errors.fields} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} />
        Đang bán (bỏ chọn để ẩn phối màu này)
      </label>
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving ? 'Đang lưu…' : submitLabel}
        </button>
        <p aria-live="polite" className="text-sm text-green-800">
          {saved && 'Đã lưu.'}
        </p>
      </div>
    </form>
  )
}
