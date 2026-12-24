import { useRef, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { TEXTAREA_CLASS } from '@/components/ui/field-class.ts'
import { FormAlert } from '@/components/ui/form-alert.tsx'
import { NoticeText } from '@/components/ui/notice-text.tsx'
import { Select } from '@/components/ui/select.tsx'
import { TextField } from '@/components/ui/text-field.tsx'
import type { AdminProduct, ProductInput } from '@/features/admin/api/admin-products-api.ts'
import { slugify } from '@/features/admin/utils/slugify.ts'
import { useCategories, useSports, type CategoryNode } from '@/features/catalog/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { GENDER_LABELS, GENDERS, type Gender } from '@/utils/labels.ts'

const SAVED = { tone: 'success', text: 'Đã lưu.' } as const

/** Danh mục phẳng để chọn, kèm tên danh mục cha: "Giày › Chạy bộ". */
function categoryOptions(nodes: CategoryNode[], parent = ''): { slug: string; label: string }[] {
  return nodes.flatMap((node) => {
    const label = parent === '' ? node.name : `${parent} › ${node.name}`
    return [{ slug: node.slug, label }, ...categoryOptions(node.children, label)]
  })
}

function readInput(form: HTMLFormElement): ProductInput {
  const data = new FormData(form)
  const description = readText(data, 'description')
  return {
    name: readText(data, 'name'),
    slug: readText(data, 'slug'),
    description: description === '' ? null : description,
    // Ô chọn chỉ có các giá trị của GENDERS
    gender: readText(data, 'gender') as Gender,
    category: readText(data, 'category'),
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
  const { formRef, errors, saving, saved, submit } = useFormSubmit(onSave)
  const slugRef = useRef<HTMLInputElement>(null)
  const chosenSports = new Set(initial?.sports.map((sport) => sport.slug))

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readInput(event.currentTarget))
  }
  // Tạo mới: gợi ý slug theo tên cho tới khi nhân viên tự sửa slug
  const suggestSlug = (name: string) => {
    if (initial === undefined && slugRef.current && slugRef.current.dataset['edited'] !== 'true') {
      slugRef.current.value = slugify(name)
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="space-y-6 rounded-xl border border-neutral-200 bg-white p-6"
    >
      <FormAlert message={errors.form} />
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
          className={TEXTAREA_CLASS}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="gender" label="Giới tính" defaultValue={initial?.gender ?? 'MEN'}>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {GENDER_LABELS[gender]}
            </option>
          ))}
        </Select>
        <Select
          // Danh mục tải xong mới vẽ lại để giá trị ban đầu được chọn đúng
          key={categories.length}
          name="category"
          label="Danh mục"
          defaultValue={initial?.category.slug ?? ''}
          error={errors.fields['category']}
        >
          <option value="" disabled>
            Chọn danh mục
          </option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.label}
            </option>
          ))}
        </Select>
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
        <Button type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : submitLabel}
        </Button>
        <NoticeText notice={saved ? SAVED : null} />
      </div>
    </form>
  )
}
