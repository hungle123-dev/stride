import { useRef, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { CARD_CLASS } from '@/components/display/card-class.ts'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { PILL_CLASS, TEXTAREA_CLASS } from '@/components/forms/field-class.ts'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { AdminProduct, ProductInput } from '@/features/admin/api/admin-products-api.ts'
import { slugify } from '@/features/admin/utils/slugify.ts'
import { useCategories, useSports, type CategoryNode } from '@/features/catalog/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { GENDER_LABELS, GENDERS, type Gender } from '@/utils/labels.ts'

// Ô tích thật, chỉ vẽ lại thành công tắc: bàn phím và trình đọc màn hình dùng như ô tích
const SWITCH =
  'relative h-6 w-11 cursor-pointer appearance-none rounded-full bg-neutral-400 before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white checked:bg-success checked:before:translate-x-5 motion-safe:before:transition-transform'

const SAVED = { tone: 'success', text: 'Đã lưu.' } as const

type FieldErrors = Partial<Record<string, string>>

interface ProductFormProps {
  /** Tiêu đề trang: nút lưu nằm cùng hàng nên form vẽ cả hàng đó. */
  heading: ReactNode
  /** Nút phụ cạnh nút lưu. */
  actions?: ReactNode
  /** Thẻ thêm ở cột phải (tóm tắt tồn kho). */
  aside?: ReactNode
  initial?: AdminProduct
  submitLabel: string
  onSave: (input: ProductInput) => Promise<unknown>
}

/** Form tạo và sửa sản phẩm (WEB-14); lỗi của API hiện đúng ô (05-api mục 3). */
export function ProductForm({
  heading,
  actions,
  aside,
  initial,
  submitLabel,
  onSave,
}: ProductFormProps) {
  const { formRef, errors, saving, saved, submit } = useFormSubmit(onSave)
  const sportsLoaded = useSports().data !== undefined

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readInput(event.currentTarget, sportsLoaded))
  }

  return (
    <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          <NoticeText notice={saved ? SAVED : null} />
          {actions}
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : submitLabel}
          </Button>
        </div>
      </div>
      <FormAlert message={errors.form} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
        <InfoCard initial={initial} errors={errors.fields} />
        <div className="space-y-4">
          <VisibilityCard initial={initial} />
          {aside}
        </div>
      </div>
    </form>
  )
}

function readInput(form: HTMLFormElement, sportsLoaded: boolean): ProductInput {
  const data = new FormData(form)
  const description = readText(data, 'description')
  return {
    name: readText(data, 'name'),
    slug: readText(data, 'slug'),
    description: description === '' ? null : description,
    // Ô chọn chỉ có các giá trị của GENDERS
    gender: readText(data, 'gender') as Gender,
    category: readText(data, 'category'),
    // Chưa có danh sách môn thì không có ô nào để tích: gửi [] là xoá hết môn của sản phẩm
    ...(sportsLoaded && { sports: data.getAll('sports').map(String) }),
    isActive: data.get('isActive') === 'on',
  }
}

function InfoCard({ initial, errors }: { initial: AdminProduct | undefined; errors: FieldErrors }) {
  const slugRef = useRef<HTMLInputElement>(null)
  // Tạo mới: gợi ý slug theo tên cho tới khi nhân viên tự sửa slug
  const suggestSlug = (name: string) => {
    if (initial === undefined && slugRef.current && slugRef.current.dataset['edited'] !== 'true') {
      slugRef.current.value = slugify(name)
    }
  }

  return (
    <section className={`${CARD_CLASS} space-y-4`}>
      <h2 className="font-medium">Thông tin sản phẩm</h2>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TextField
          name="name"
          label="Tên sản phẩm"
          defaultValue={initial?.name}
          error={errors['name']}
          onChange={(event) => suggestSlug(event.currentTarget.value)}
        />
        <TextField
          ref={slugRef}
          name="slug"
          label="Slug"
          hint="Phần cuối của đường dẫn: chữ thường không dấu, số, gạch ngang"
          defaultValue={initial?.slug}
          error={errors['slug']}
          onChange={(event) => (event.currentTarget.dataset['edited'] = 'true')}
        />
        <CategorySelect initial={initial} error={errors['category']} />
        <Select name="gender" label="Giới tính" defaultValue={initial?.gender ?? 'MEN'}>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {GENDER_LABELS[gender]}
            </option>
          ))}
        </Select>
      </div>
      <SportPills initial={initial} />
      <label className="block space-y-1 text-sm font-medium">
        Mô tả
        <textarea
          name="description"
          rows={4}
          defaultValue={initial?.description ?? ''}
          className={TEXTAREA_CLASS}
        />
      </label>
    </section>
  )
}

function VisibilityCard({ initial }: { initial: AdminProduct | undefined }) {
  return (
    <section className={`${CARD_CLASS} space-y-3 text-sm`}>
      <h2 className="text-base font-medium">Hiển thị</h2>
      <label className="flex w-fit cursor-pointer items-center gap-3 font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={initial?.isActive ?? true}
          aria-describedby="is-active-hint"
          className={SWITCH}
        />
        Đang bán
      </label>
      <p id="is-active-hint" className="text-neutral-500">
        Sản phẩm ẩn không hiện với khách, nhưng đơn cũ vẫn xem được.
      </p>
    </section>
  )
}

function CategorySelect({
  initial,
  error,
}: {
  initial: AdminProduct | undefined
  error: string | undefined
}) {
  const categories = categoryOptions(useCategories().data ?? [])
  return (
    <Select
      // Danh mục tải xong mới vẽ lại để giá trị ban đầu được chọn đúng
      key={categories.length}
      name="category"
      label="Danh mục"
      defaultValue={initial?.category.slug ?? ''}
      error={error}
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
  )
}

function SportPills({ initial }: { initial: AdminProduct | undefined }) {
  const sports = useSports().data ?? []
  const chosen = new Set(initial?.sports.map((sport) => sport.slug))
  return (
    // key: môn tải xong mới vẽ lại để ô đã chọn được tích đúng
    <fieldset key={sports.length}>
      <legend className="mb-2 text-sm font-medium">Môn thể thao</legend>
      <div className="flex flex-wrap gap-2 text-sm">
        {sports.map((sport) => (
          <label key={sport.slug} className={PILL_CLASS}>
            <input
              type="checkbox"
              name="sports"
              value={sport.slug}
              defaultChecked={chosen.has(sport.slug)}
              className="size-4 accent-ink"
            />
            {sport.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Danh mục phẳng để chọn, kèm tên danh mục cha: "Giày › Chạy bộ". */
function categoryOptions(nodes: CategoryNode[], parent = ''): { slug: string; label: string }[] {
  return nodes.flatMap((node) => {
    const label = parent === '' ? node.name : `${parent} › ${node.name}`
    return [{ slug: node.slug, label }, ...categoryOptions(node.children, label)]
  })
}
