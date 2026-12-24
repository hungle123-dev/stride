import { useId, type FormEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { Disclosure } from '@/components/ui/disclosure.tsx'
import { FIELD_CLASS } from '@/components/ui/field-class.ts'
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
}

/** Bộ lọc trang danh sách (WEB-02); số trong ngoặc lấy từ `GET /products/facets`. */
export function FilterSidebar({ params, facets, onToggle, onSet }: SidebarProps) {
  const onSale = params.get('onSale') === 'true'
  return (
    <aside aria-label="Bộ lọc">
      {facetGroups(facets).map((group) => (
        <FilterGroup
          key={group.name}
          {...group}
          selected={selectedValues(params, group.name)}
          onToggle={onToggle}
        />
      ))}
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
      <PriceForm key={params.toString()} params={params} onSet={onSet} />
    </aside>
  )
}

function facetGroups(facets: ProductFacets | undefined): Group[] {
  const labelled = (rows: { value: string; count: number }[], labels?: Record<string, string>) =>
    rows.map((row) => ({ ...row, label: labels ? labelOf(labels, row.value) : row.value }))
  return [
    {
      title: 'Giới tính',
      name: 'gender',
      look: 'list',
      options: labelled(facets?.gender ?? [], GENDER_LABELS),
    },
    {
      title: 'Danh mục',
      name: 'category',
      look: 'list',
      options: (facets?.category ?? []).map((c) => ({
        value: c.slug,
        label: c.name,
        count: c.count,
      })),
    },
    {
      title: 'Môn thể thao',
      name: 'sport',
      look: 'list',
      options: (facets?.sport ?? []).map((s) => ({
        value: s.value,
        label: s.name,
        count: s.count,
      })),
    },
    { title: 'Size', name: 'size', look: 'size', options: labelled(facets?.size ?? []) },
    {
      title: 'Màu',
      name: 'color',
      look: 'color',
      options: labelled(facets?.color ?? [], COLOR_LABELS),
    },
  ]
}

function PriceForm({ params, onSet }: Pick<SidebarProps, 'params' | 'onSet'>) {
  const id = useId()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSet({ minPrice: readText(form, 'minPrice'), maxPrice: readText(form, 'maxPrice') })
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
        className={FIELD_CLASS}
      />
    </div>
  )
  return (
    <Disclosure title="Khoảng giá (VND)">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {field('minPrice', 'Giá từ', 'Từ')}
          {field('maxPrice', 'Giá đến', 'Đến')}
        </div>
        <Button type="submit" variant="secondary" size="sm">
          Áp dụng
        </Button>
      </form>
    </Disclosure>
  )
}
