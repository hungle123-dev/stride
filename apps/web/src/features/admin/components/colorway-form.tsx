import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { PILL_CLASS } from '@/components/forms/field-class.ts'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminColorway, ColorwayInput } from '@/features/admin/api/admin-products-api.ts'
import { useImageRows } from '@/features/admin/hooks/use-image-rows.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { COLOR_SWATCHES } from '@/utils/color-swatches.ts'
import { readText } from '@/utils/form-data.ts'
import { COLOR_LABELS } from '@/utils/labels.ts'
import { ImageListField } from './image-list-field.tsx'

const SAVED = { tone: 'success', text: 'Đã lưu.' } as const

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
  const { formRef, errors, saving, saved, submit } = useFormSubmit(onSave)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readInput(event.currentTarget, images.filled))
  }

  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-4">
      <FormAlert message={errors.form} />
      <ColorwayFields initial={initial} errors={errors.fields} />
      <ColorPills chosen={initial?.colors ?? []} error={errors.fields['colors']} />
      <ImageListField images={images} errors={errors.fields} />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={initial?.isActive ?? true}
          className="size-4 accent-ink"
        />
        Đang bán (bỏ chọn để ẩn phối màu này)
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : submitLabel}
        </Button>
        <NoticeText notice={saved ? SAVED : null} />
      </div>
    </form>
  )
}

function readInput(form: HTMLFormElement, images: ColorwayInput['images']): ColorwayInput {
  const data = new FormData(form)
  const salePrice = readText(data, 'salePrice')
  return {
    styleCode: readText(data, 'styleCode'),
    name: readText(data, 'name'),
    colors: data.getAll('colors').map(String),
    // Ô số để trống gửi NaN cho API báo lỗi đúng ô, thay vì lặng lẽ thành 0
    price: Number(readText(data, 'price') || Number.NaN),
    salePrice: salePrice === '' ? null : Number(salePrice),
    isActive: data.get('isActive') === 'on',
    images,
  }
}

function ColorwayFields({ initial, errors }: ColorwayFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        name="styleCode"
        label="Mã style"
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
        type="number"
        min={1}
        defaultValue={initial?.price}
        error={errors['price']}
      />
      <TextField
        name="salePrice"
        label="Giá sale (VND)"
        type="number"
        min={1}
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
          <label key={value} className={PILL_CLASS}>
            <input
              type="checkbox"
              name="colors"
              value={value}
              defaultChecked={chosen.includes(value)}
              className="size-4 accent-ink"
            />
            <span
              aria-hidden="true"
              className="size-3.5 rounded-full border border-neutral-300"
              style={{ background: COLOR_SWATCHES[value] }}
            />
            {label}
          </label>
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
