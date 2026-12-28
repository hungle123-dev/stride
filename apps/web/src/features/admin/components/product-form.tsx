import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { NoticeText } from '@/components/feedback/notice-text.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Switch } from '@/components/forms/switch.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Textarea } from '@/components/forms/textarea.tsx'
import type { AdminProduct, ProductInput } from '@/features/admin/api/admin-products-api.ts'
import { useTaxonomy } from '@/features/admin/api/use-taxonomy.ts'
import { useVersionedSave } from '@/features/admin/hooks/use-versioned-save.ts'
import { categoryOptions } from '@/features/admin/utils/category-options.ts'
import { SAVED } from '@/features/admin/utils/saved-notice.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { useUnsaved } from '@/hooks/use-unsaved.ts'
import { readText } from '@/utils/form-data.ts'
import { GENDER_LABELS, GENDERS, type Gender } from '@/utils/labels.ts'

// Ô tích thật, chỉ vẽ lại thành công tắc: bàn phím và trình đọc màn hình dùng như ô tích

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
  const save = useVersionedSave(initial?.version, onSave)
  const { formRef, errors, saving, saved, submit } = useFormSubmit(save)
  const [changed, setChanged] = useState(false)
  const sports = useTaxonomy('sports')
  const categories = useTaxonomy('categories')
  const failedList = sports.isLoadingError ? sports : categories.isLoadingError ? categories : null
  // Đang gửi thì không tính là dở: tạo xong trang tự chuyển đi
  const failed = errors.form !== undefined || Object.keys(errors.fields).length > 0
  useUnsaved(changed || (failed && !saving))

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setChanged(false)
    const loaded = { sports: !!sports.data, category: !!categories.data }
    void submit(readInput(event.currentTarget, loaded))
  }

  return (
    <form
      onChange={() => setChanged(true)}
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          <NoticeText notice={saved && !changed ? SAVED : null} />
          {actions}
          <Button type="submit" disabled={saving}>
            {saving ? 'Đang lưu…' : submitLabel}
          </Button>
        </div>
      </div>
      <FormAlert message={errors.form} />
      {failedList && <ErrorMessage what="danh mục và môn" error={failedList.error} />}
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

function readInput(
  form: HTMLFormElement,
  loaded: { sports: boolean; category: boolean },
): ProductInput {
  const data = new FormData(form)
  const slug = readText(data, 'slug')
  const description = readText(data, 'description')
  return {
    name: readText(data, 'name'),
    ...(slug && { slug }),
    description: description === '' ? null : description,
    // Ô chọn chỉ có các giá trị của GENDERS
    gender: readText(data, 'gender') as Gender,
    ...(loaded.category && { category: readText(data, 'category') }),
    // Chưa có danh sách môn thì không có ô nào để tích: gửi [] là xoá hết môn của sản phẩm
    ...(loaded.sports && { sports: data.getAll('sports').map(String) }),
    isActive: data.get('isActive') === 'on',
  }
}

function InfoCard({ initial, errors }: { initial: AdminProduct | undefined; errors: FieldErrors }) {
  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">Thông tin sản phẩm</h2>
      <TextField
        name="name"
        label="Tên sản phẩm"
        defaultValue={initial?.name}
        error={errors['name']}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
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
      <Textarea
        label="Mô tả"
        name="description"
        rows={4}
        defaultValue={initial?.description ?? ''}
      />
      <Disclosure title="Tùy chỉnh đường dẫn" open={Boolean(errors['slug'])}>
        <TextField
          name="slug"
          label="Đường dẫn sản phẩm"
          defaultValue={initial?.slug}
          hint={
            initial
              ? 'Đổi đường dẫn có thể khiến liên kết cũ không mở được. Để trống để giữ nguyên.'
              : 'Để trống để tự tạo theo tên sản phẩm.'
          }
          error={errors['slug']?.replace(/^Slug/, 'Đường dẫn')}
        />
      </Disclosure>
    </Card>
  )
}

function VisibilityCard({ initial }: { initial: AdminProduct | undefined }) {
  const [active, setActive] = useState(initial?.isActive ?? false)
  const canPublish =
    initial?.colorways.some(
      (color) =>
        color.isActive && color.images.length > 0 && color.skus.some((sku) => sku.isActive),
    ) ?? false
  return (
    <Card className="space-y-3 text-sm">
      <h2 className="text-base font-semibold">Hiển thị</h2>
      <Switch
        name="isActive"
        disabled={!initial?.isActive && !canPublish}
        checked={active}
        onChange={(event) => setActive(event.currentTarget.checked)}
        aria-describedby="is-active-hint"
      >
        Hiển thị trên cửa hàng
      </Switch>
      <p id="is-active-hint" className="text-neutral-500">
        {!initial
          ? 'Sau khi tạo, thêm phối màu, ảnh, giá và size ở bước tiếp theo.'
          : !canPublish
            ? 'Cần ít nhất một phối màu đang bật có ảnh và size trước khi hiển thị.'
            : !active
              ? 'Sản phẩm được ẩn khỏi cửa hàng. Đơn đã đặt vẫn giữ thông tin sản phẩm.'
              : 'Khách chỉ thấy những phối màu đang bật.'}
      </p>
    </Card>
  )
}

function CategorySelect({
  initial,
  error,
}: {
  initial: AdminProduct | undefined
  error: string | undefined
}) {
  const categories = categoryOptions(useTaxonomy('categories').data ?? [])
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
  const sports = useTaxonomy('sports').data ?? []
  const chosen = new Set(initial?.sports.map((sport) => sport.slug))
  return (
    // key: môn tải xong mới vẽ lại để ô đã chọn được tích đúng
    <fieldset key={sports.length}>
      <legend className="mb-2 text-sm font-medium">Môn thể thao</legend>
      <div className="flex flex-wrap gap-2 text-sm">
        {sports.map((sport) => (
          <Checkbox
            key={sport.slug}
            look="pill"
            name="sports"
            value={sport.slug}
            defaultChecked={chosen.has(sport.slug)}
          >
            {sport.name}
            {!sport.isActive && ' (đang ẩn)'}
          </Checkbox>
        ))}
      </div>
    </fieldset>
  )
}
