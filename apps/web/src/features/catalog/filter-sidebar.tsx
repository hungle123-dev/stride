import { useId, type FormEvent } from 'react'
import { readText } from '../../shared/form-data.ts'
import { COLOR_LABELS, GENDER_LABELS, labelOf } from '../../shared/labels.ts'
import { Button } from '../../shared/ui/button.tsx'
import { selectedValues, type MultiKey } from './listing-params.ts'
import type { ProductFacets } from './products-api.ts'

interface Option {
  value: string
  label: string
  count: number
}

interface SidebarProps {
  params: URLSearchParams
  facets: ProductFacets | undefined
  onToggle: (key: MultiKey, value: string) => void
  onSet: (key: string, value: string) => void
}

/** Giá trị đang chọn luôn hiện, kể cả khi facet không còn đếm được nó, để khách bỏ chọn được. */
function withSelected(options: Option[], selected: string[]): Option[] {
  const missing = selected
    .filter((value) => !options.some((option) => option.value === value))
    .map((value) => ({ value, label: value, count: 0 }))
  return [...options, ...missing]
}

function CheckboxGroup({
  title,
  name,
  options,
  selected,
  onToggle,
}: {
  title: string
  name: MultiKey
  options: Option[]
  selected: string[]
  onToggle: SidebarProps['onToggle']
}) {
  const all = withSelected(options, selected)
  if (all.length === 0) return null
  return (
    <fieldset className="border-b border-neutral-200 py-4">
      <legend className="mb-2 font-medium">{title}</legend>
      <ul className="space-y-2 text-sm">
        {all.map((option) => (
          <li key={option.value}>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                name={name}
                checked={selected.includes(option.value)}
                onChange={() => onToggle(name, option.value)}
              />
              {option.label} <span className="text-neutral-500">({option.count})</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

function PriceForm({ params, onSet }: Pick<SidebarProps, 'params' | 'onSet'>) {
  const id = useId()
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    onSet('minPrice', readText(form, 'minPrice'))
    onSet('maxPrice', readText(form, 'maxPrice'))
  }
  return (
    <form onSubmit={submit} className="border-b border-neutral-200 py-4 text-sm">
      <fieldset>
        <legend className="mb-2 font-medium">Giá (VND)</legend>
        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-min`} className="sr-only">
            Giá từ
          </label>
          <input
            id={`${id}-min`}
            name="minPrice"
            type="number"
            min={0}
            step={1000}
            placeholder="Từ"
            defaultValue={params.get('minPrice') ?? ''}
            className="w-full rounded border border-neutral-300 px-2 py-1"
          />
          <label htmlFor={`${id}-max`} className="sr-only">
            Giá đến
          </label>
          <input
            id={`${id}-max`}
            name="maxPrice"
            type="number"
            min={0}
            step={1000}
            placeholder="Đến"
            defaultValue={params.get('maxPrice') ?? ''}
            className="w-full rounded border border-neutral-300 px-2 py-1"
          />
        </div>
        <Button type="submit" variant="link" className="mt-2">
          Áp dụng
        </Button>
      </fieldset>
    </form>
  )
}

/** Bộ lọc trang danh sách (WEB-02); số trong ngoặc lấy từ `GET /products/facets`. */
export function FilterSidebar({ params, facets, onToggle, onSet }: SidebarProps) {
  const options = (rows: { value: string; count: number }[], labels?: Record<string, string>) =>
    rows.map((row) => ({ ...row, label: labels ? labelOf(labels, row.value) : row.value }))
  const groups: { title: string; name: MultiKey; options: Option[] }[] = [
    { title: 'Giới tính', name: 'gender', options: options(facets?.gender ?? [], GENDER_LABELS) },
    {
      title: 'Danh mục',
      name: 'category',
      options: (facets?.category ?? []).map((c) => ({
        value: c.slug,
        label: c.name,
        count: c.count,
      })),
    },
    {
      title: 'Môn thể thao',
      name: 'sport',
      options: (facets?.sport ?? []).map((s) => ({
        value: s.value,
        label: s.name,
        count: s.count,
      })),
    },
    { title: 'Size', name: 'size', options: options(facets?.size ?? []) },
    { title: 'Màu', name: 'color', options: options(facets?.color ?? [], COLOR_LABELS) },
  ]
  const onSale = params.get('onSale') === 'true'

  return (
    <aside aria-label="Bộ lọc">
      {groups.map((group) => (
        <CheckboxGroup
          key={group.name}
          {...group}
          selected={selectedValues(params, group.name)}
          onToggle={onToggle}
        />
      ))}
      <div className="border-b border-neutral-200 py-4 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={onSale}
            onChange={() => onSet('onSale', onSale ? '' : 'true')}
          />
          Đang giảm giá <span className="text-neutral-500">({facets?.onSale ?? 0})</span>
        </label>
      </div>
      <PriceForm key={params.toString()} params={params} onSet={onSet} />
    </aside>
  )
}
