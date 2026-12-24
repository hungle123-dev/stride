import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { FIELD_CLASS } from '@/components/forms/field-class.ts'
import type { ProductFacets } from '@/features/catalog/api/products-api.ts'
import { selectedValues, type MultiKey } from '@/features/catalog/utils/listing-params.ts'
import { readText } from '@/utils/form-data.ts'
import { COLOR_LABELS, GENDER_LABELS, labelOf } from '@/utils/labels.ts'
import { FilterGroup, type FilterLook, type FilterOption } from './filter-group.tsx'

/** Đổi nhiều tham số trong một lần điều hướng (giá từ và giá đến cùng lúc). */
export type SetParams = (changes: Record<string, string>) => void

interface SidebarProps {
  params: URLSearchParams
  facets: ProductFacets | undefined
  onToggle: (key: MultiKey, value: string) => void
  onSet: SetParams
}

interface Group {
  title: string
  name: MultiKey
  look: FilterLook
  options: FilterOption[]
  collapsed?: boolean
}

/** Bộ lọc trang danh sách (WEB-02); số trong ngoặc lấy từ `GET /products/facets`. */
export function FilterSidebar({ params, facets, onToggle, onSet }: SidebarProps) {
  const onSale = params.get('onSale') === 'true'
  const hasPrice = params.has('minPrice') || params.has('maxPrice')
  const { before, after, last } = facetGroups(facets)
  const show = (group: Group) => (
    <FilterGroup
      key={group.name}
      {...group}
      selected={selectedValues(params, group.name)}
      onToggle={onToggle}
    />
  )
  return (
    <aside aria-label="Bộ lọc">
      {before.map(show)}
      <Disclosure title="Ưu đãi" count={onSale ? 1 : 0}>
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={onSale}
            onChange={() => onSet({ onSale: onSale ? '' : 'true' })}
            className="size-5 accent-ink"
          />
          Đang giảm giá <span className="text-neutral-500">({facets?.onSale ?? 0})</span>
        </label>
      </Disclosure>
      {after.map(show)}
      <PriceForm key={params.toString()} params={params} onSet={onSet} open={hasPrice} />
      {show(last)}
    </aside>
  )
}

/** Thứ tự theo mock: danh mục, giới tính, [ưu đãi], size, màu, [khoảng giá], môn. */
function facetGroups(facets: ProductFacets | undefined): {
  before: Group[]
  after: Group[]
  last: Group
} {
  const labelled = (rows: { value: string; count: number }[], labels?: Record<string, string>) =>
    rows.map((row) => ({ ...row, label: labels ? labelOf(labels, row.value) : row.value }))
  const category = (facets?.category ?? []).map(({ slug, name, count }) => ({
    value: slug,
    label: name,
    count,
  }))
  const sport = (facets?.sport ?? []).map(({ value, name, count }) => ({
    value,
    label: name,
    count,
  }))
  return {
    before: [
      { title: 'Danh mục', name: 'category', look: 'text', options: category },
      {
        title: 'Giới tính',
        name: 'gender',
        look: 'list',
        options: labelled(facets?.gender ?? [], GENDER_LABELS),
      },
    ],
    after: [
      { title: 'Size', name: 'size', look: 'size', options: labelled(facets?.size ?? []) },
      {
        title: 'Màu',
        name: 'color',
        look: 'color',
        options: labelled(facets?.color ?? [], COLOR_LABELS),
      },
    ],
    last: { title: 'Môn thể thao', name: 'sport', look: 'list', options: sport, collapsed: true },
  }
}

function PriceForm({
  params,
  onSet,
  open,
}: Pick<SidebarProps, 'params' | 'onSet'> & { open: boolean }) {
  const id = useId()
  const [reversed, setReversed] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const minPrice = readText(form, 'minPrice')
    const maxPrice = readText(form, 'maxPrice')
    // API từ chối khoảng giá ngược bằng 400, làm cả danh sách thành trang lỗi: chặn ngay ở form
    const wrong = minPrice !== '' && maxPrice !== '' && Number(minPrice) > Number(maxPrice)
    setReversed(wrong)
    if (!wrong) onSet({ minPrice, maxPrice })
  }
  const field = (name: 'minPrice' | 'maxPrice', label: string, placeholder: string) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="sr-only">
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        type="number"
        min={0}
        step={1000}
        placeholder={placeholder}
        defaultValue={params.get(name) ?? ''}
        aria-invalid={reversed || undefined}
        aria-describedby={reversed ? `${id}-error` : undefined}
        className={FIELD_CLASS}
      />
    </div>
  )
  return (
    <Disclosure title="Khoảng giá (VND)" open={open}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {field('minPrice', 'Giá từ', 'Từ')}
          {field('maxPrice', 'Giá đến', 'Đến')}
        </div>
        {reversed && (
          <p id={`${id}-error`} role="alert" className="text-sm text-danger">
            Giá từ phải nhỏ hơn hoặc bằng giá đến.
          </p>
        )}
        <Button type="submit" variant="secondary" size="sm">
          Áp dụng
        </Button>
      </form>
    </Disclosure>
  )
}
