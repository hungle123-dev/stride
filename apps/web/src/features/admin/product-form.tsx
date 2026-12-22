import { useRef, useState, type FormEvent } from 'react'
import type { AdminProduct, Gender, ProductInput } from './admin-products-api.ts'
import { slugify } from './slugify.ts'
import { useCategories, useSports, type CategoryNode } from '../catalog/index.ts'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '../../shared/form-errors.ts'
import { GENDER_LABELS } from '../../shared/labels.ts'
import { TextField } from '../../shared/ui/text-field.tsx'

const GENDERS: Gender[] = ['MEN', 'WOMEN', 'KIDS', 'UNISEX']

/** Danh mục phẳng để chọn, kèm tên danh mục cha: "Giày › Chạy bộ". */
function categoryOptions(nodes: CategoryNode[], parent = ''): { slug: string; label: string }[] {
  return nodes.flatMap((node) => {
    const label = parent === '' ? node.name : `${parent} › ${node.name}`
    return [{ slug: node.slug, label }, ...categoryOptions(node.children, label)]
  })
}

function readInput(form: HTMLFormElement): ProductInput {
  const data = new FormData(form)
  const text = (name: string) => String(data.get(name) ?? '').trim()
  return {
    name: text('name'),
    slug: text('slug'),
    description: text('description') === '' ? null : text('description'),
    gender: text('gender') as Gender,
    category: text('category'),
    sports: data.getAll('sports').map(String),
    isActive: data.get('isActive') === 'on',
  }
}

/** Form tạo và sửa sản phẩm (WEB-14); lỗi của API hiện đúng ô (05-api mục 3). */
export function ProductForm({
  initial,
  submitLabel,
  onSave,
}: {
  initial?: AdminProduct
  submitLabel: string
  onSave: (input: ProductInput) => Promise<unknown>
}) {
  const categories = categoryOptions(useCategories().data ?? [])
  const sports = useSports().data ?? []
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const slugRef = useRef<HTMLInputElement>(null)
  const chosenSports = new Set(initial?.sports.map((sport) => sport.slug))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setSaved(false)
    try {
      await onSave(readInput(event.currentTarget))
      setErrors(NO_ERRORS)
      setSaved(true)
    } catch (error) {
      setErrors(formErrorsFrom(error))
    } finally {
      setSaving(false)
    }
  }
  // Tạo mới: gợi ý slug theo tên cho tới khi nhân viên tự sửa slug
  const suggestSlug = (name: string) => {
    if (initial === undefined && slugRef.current && slugRef.current.dataset['edited'] !== 'true') {
      slugRef.current.value = slugify(name)
    }
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="space-y-4 rounded border border-neutral-200 bg-white p-6"
    >
      {errors.form && (
        <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
          {errors.form}
        </p>
      )}
      <TextField
        name="name"
        label="Tên sản phẩm"
        defaultValue={initial?.name}
        error={errors.fields['name']}
        onChange={(event) => suggestSlug(event.currentTarget.value)}
      />
      <TextField
        ref={slugRef}
        name="slug"
        label="Slug"
        hint="Phần cuối của đường dẫn: chữ thường không dấu, số, gạch ngang"
        defaultValue={initial?.slug}
        error={errors.fields['slug']}
        onChange={(event) => (event.currentTarget.dataset['edited'] = 'true')}
      />
      <label className="block space-y-1 text-sm font-medium">
        Mô tả
        <textarea
          name="description"
          rows={4}
          defaultValue={initial?.description ?? ''}
          className="block w-full rounded border border-neutral-300 px-3 py-2 font-normal"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm font-medium">
          Giới tính
          <select
            name="gender"
            defaultValue={initial?.gender ?? 'MEN'}
            className="block w-full rounded border border-neutral-300 px-3 py-2 font-normal"
          >
            {GENDERS.map((gender) => (
              <option key={gender} value={gender}>
                {GENDER_LABELS[gender]}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm font-medium">
          Danh mục
          <select
            // Danh mục tải xong mới vẽ lại để giá trị ban đầu được chọn đúng
            key={categories.length}
            name="category"
            defaultValue={initial?.category.slug ?? ''}
            aria-invalid={errors.fields['category'] ? true : undefined}
            className="block w-full rounded border border-neutral-300 px-3 py-2 font-normal"
          >
            <option value="" disabled>
              Chọn danh mục
            </option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.label}
              </option>
            ))}
          </select>
          {errors.fields['category'] && (
            <span className="block text-sm font-normal text-red-700">
              {errors.fields['category']}
            </span>
          )}
        </label>
      </div>
      <fieldset key={sports.length}>
        <legend className="mb-2 text-sm font-medium">Môn thể thao</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {sports.map((sport) => (
            <label key={sport.slug} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="sports"
                value={sport.slug}
                defaultChecked={chosenSports.has(sport.slug)}
              />
              {sport.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} />
        Đang bán (bỏ chọn để ẩn với khách)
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
