import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import type { CategoryNode } from '@/features/catalog/api/categories-api.ts'
import type { ProductFacets } from '@/features/catalog/api/products-api.ts'
import { useCategories } from '@/features/catalog/api/use-categories.ts'
import { useSports } from '@/features/catalog/api/use-sports.ts'
import { PricePresets } from '@/features/catalog/components/price-presets.tsx'
import { filterName } from '@/features/catalog/utils/filter-name.ts'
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
  const tree = useCategories().data ?? []
  const sports = useSports().data ?? []
  const { category, size, more } = facetGroups(facets, tree)
  const show = (group: Group) => (
    <FilterGroup
      key={group.name}
      {...group}
      selected={selectedValues(params, group.name)}
      nameOf={(value) => filterName(group.name, value, { tree, sports })}
      onToggle={onToggle}
    />
  )
  return (
    <aside aria-label="Bộ lọc">
      {show(category)}
      <PriceForm params={params} onSet={onSet} />
      {show(size)}
      {more.map(show)}
      <Disclosure title="Ưu đãi" count={onSale ? 1 : 0} open={onSale}>
        <Checkbox checked={onSale} onChange={() => onSet({ onSale: onSale ? '' : 'true' })}>
          Đang giảm giá <span className="text-neutral-500">({facets?.onSale ?? 0})</span>
        </Checkbox>
      </Disclosure>
    </aside>
  )
}

/** Thứ tự theo mock: loại sản phẩm, [khoảng giá], size; nhóm còn lại gập sẵn ở dưới. */
function facetGroups(
  facets: ProductFacets | undefined,
  tree: CategoryNode[],
): {
  category: Group
  size: Group
  more: Group[]
} {
  const labelled = (rows: { value: string; count: number }[], labels?: Record<string, string>) =>
    rows.map((row) => ({ ...row, label: labels ? labelOf(labels, row.value) : row.value }))
  const categories = categoryOptions(facets?.category ?? [], tree)
  const sports = (facets?.sport ?? []).map(({ value, name, count }) => ({
    value,
    label: name,
    count,
  }))
  return {
    category: { title: 'Loại sản phẩm', name: 'category', look: 'list', options: categories },
    size: {
      title: 'Size còn hàng',
      name: 'size',
      look: 'size',
      options: labelled(facets?.size ?? []),
    },
    more: [
      {
        title: 'Giới tính',
        name: 'gender',
        look: 'list',
        options: labelled(facets?.gender ?? [], GENDER_LABELS),
        collapsed: true,
      },
      {
        title: 'Màu',
        name: 'color',
        look: 'color',
        options: labelled(facets?.color ?? [], COLOR_LABELS),
        collapsed: true,
      },
      { title: 'Môn thể thao', name: 'sport', look: 'list', options: sports, collapsed: true },
    ],
  }
}

function PriceForm({ params, onSet }: Pick<SidebarProps, 'params' | 'onSet'>) {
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
    <TextInput
      aria-label={label}
      name={name}
      type="number"
      min={0}
      step={1000}
      placeholder={placeholder}
      defaultValue={params.get(name) ?? ''}
      aria-invalid={reversed || undefined}
      aria-describedby={reversed ? `${id}-error` : undefined}
    />
  )
  return (
    <Disclosure title="Khoảng giá">
      <PricePresets params={params} onSet={onSet} />
      {/* key chỉ theo giá: đổi giá thì ô hiện số mới mà không dựng lại cả khối (mất focus) */}
      <form
        key={`${params.get('minPrice')}-${params.get('maxPrice')}`}
        onSubmit={submit}
        className="mt-4 space-y-3"
      >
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

/** Xếp theo cây danh mục, mục con đứng ngay dưới mục cha; chưa có cây thì giữ thứ tự của facet. */
function categoryOptions(rows: ProductFacets['category'], tree: CategoryNode[]): FilterOption[] {
  const order = tree.flatMap((root) => [root, ...root.children]).map((node) => node.slug)
  const children = new Set(tree.flatMap((root) => root.children.map((node) => node.slug)))
  return rows
    .map(({ slug, name, count }) => ({
      value: slug,
      label: name,
      count,
      indent: children.has(slug),
    }))
    .toSorted((a, b) => order.indexOf(a.value) - order.indexOf(b.value))
}
