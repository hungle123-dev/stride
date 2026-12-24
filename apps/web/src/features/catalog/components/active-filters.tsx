import { Chip } from '@/components/actions/chip.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import type { ProductFacets } from '@/features/catalog/api/products-api.ts'
import {
  clearFilters,
  MULTI_KEYS,
  selectedValues,
  toggleValue,
} from '@/features/catalog/utils/listing-params.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { COLOR_LABELS, GENDER_LABELS, labelOf } from '@/utils/labels.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { withParam } from '@/utils/url-params.ts'

interface Chip {
  label: string
  next: URLSearchParams
}

/**
 * Chip của từng bộ lọc đang bật, bấm để bỏ; "Xoá bộ lọc" bỏ hết nhưng giữ từ khoá và sắp xếp.
 * Không có bộ lọc nào thì không hiện gì.
 */
export function ActiveFilters({
  params,
  facets,
  onChange,
}: {
  params: URLSearchParams
  facets: ProductFacets | undefined
  onChange: (next: URLSearchParams) => void
}) {
  const chips = chipsOf(params, facets)
  if (chips.length === 0) return null
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <ul aria-label="Bộ lọc đang chọn" className="contents">
        {chips.map(({ label, next }) => (
          <li key={label}>
            <Chip label={label} onRemove={() => onChange(next)} />
          </li>
        ))}
      </ul>
      <TextButton
        tone="underline"
        onClick={() => onChange(clearFilters(params))}
        className="px-2 text-sm"
      >
        Xoá bộ lọc
      </TextButton>
    </div>
  )
}

function chipsOf(params: URLSearchParams, facets: ProductFacets | undefined): Chip[] {
  const name = (key: string, value: string): string => {
    if (key === 'gender') return labelOf(GENDER_LABELS, value)
    if (key === 'color') return labelOf(COLOR_LABELS, value)
    if (key === 'size') return sizeLabel(value, 'Size ')
    if (key === 'category') return facets?.category.find((c) => c.slug === value)?.name ?? value
    return facets?.sport.find((s) => s.value === value)?.name ?? value
  }
  const multi = MULTI_KEYS.flatMap((key) =>
    selectedValues(params, key).map((value) => ({
      label: name(key, value),
      next: toggleValue(params, key, value),
    })),
  )
  const single = (key: string, label: string): Chip[] =>
    params.get(key) ? [{ label, next: withParam(params, key, '') }] : []
  const min = params.get('minPrice')
  const max = params.get('maxPrice')
  return [
    ...multi,
    ...single('onSale', 'Đang giảm giá'),
    ...single('minPrice', `Từ ${formatVnd(Number(min))}`),
    ...single('maxPrice', `Đến ${formatVnd(Number(max))}`),
  ]
}
