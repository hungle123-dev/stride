import { Chip } from '@/components/actions/chip.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { useCategories } from '@/features/catalog/api/use-categories.ts'
import { useSports } from '@/features/catalog/api/use-sports.ts'
import { filterName } from '@/features/catalog/utils/filter-name.ts'
import {
  clearFilters,
  MULTI_KEYS,
  selectedValues,
  toggleValue,
} from '@/features/catalog/utils/listing-params.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { withParam } from '@/utils/url-params.ts'

interface Chip {
  label: string
  next: URLSearchParams
}

type Names = Parameters<typeof filterName>[2]

/**
 * Chip của từng bộ lọc đang bật, bấm để bỏ; "Xoá bộ lọc" bỏ hết nhưng giữ từ khoá và sắp xếp.
 * Không có bộ lọc nào thì không hiện gì.
 */
export function ActiveFilters({
  params,
  onChange,
}: {
  params: URLSearchParams
  onChange: (next: URLSearchParams) => void
}) {
  const tree = useCategories().data ?? []
  const sports = useSports().data ?? []
  const chips = chipsOf(params, { tree, sports })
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

function chipsOf(params: URLSearchParams, names: Names): Chip[] {
  const multi = MULTI_KEYS.flatMap((key) =>
    selectedValues(params, key).map((value) => ({
      label: key === 'size' ? sizeLabel(value, 'Size ') : filterName(key, value, names),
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
