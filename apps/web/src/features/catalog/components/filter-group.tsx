import { Disclosure } from '@/components/display/disclosure.tsx'
import { Swatch } from '@/components/display/swatch.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { ChoiceTile } from '@/components/forms/choice-tile.tsx'
import type { MultiKey } from '@/features/catalog/utils/listing-params.ts'
import { sizeLabel } from '@/utils/size-label.ts'

export interface FilterOption {
  value: string
  label: string
  count: number
  /** Mục con của lựa chọn đứng trước: thụt vào. */
  indent?: boolean
}

/** Cách hiện lựa chọn: danh sách ô tích, chữ trơn (danh mục), lưới ô size, hay chấm màu. */
export type FilterLook = 'list' | 'text' | 'size' | 'color'

interface FilterGroupProps {
  title: string
  name: MultiKey
  options: FilterOption[]
  selected: string[]
  look: FilterLook
  onToggle: (key: MultiKey, value: string) => void
  /** Tên của giá trị đang chọn mà facet chưa về hay không đếm. */
  nameOf?: (value: string) => string
  /** Gập sẵn những nhóm ít dùng; nhóm đang có lựa chọn thì luôn mở. */
  collapsed?: boolean
}

const LAYOUTS: Record<FilterLook, string> = {
  list: 'space-y-3',
  text: 'space-y-2',
  size: 'grid grid-cols-4 gap-1.5 md:grid-cols-3',
  color: 'grid grid-cols-3 gap-x-2 gap-y-4',
}

const asIs = (value: string) => value

/** Một nhóm bộ lọc gập được; tiêu đề ghi số lựa chọn đang bật. */
export function FilterGroup({
  title,
  name,
  options,
  selected,
  look,
  onToggle,
  nameOf = asIs,
  collapsed = false,
}: FilterGroupProps) {
  const all = withSelected(options, selected, nameOf)
  if (all.length === 0) return null
  return (
    <Disclosure title={title} count={selected.length} open={!collapsed || selected.length > 0}>
      <fieldset>
        <legend className="sr-only">{title}</legend>
        <ul className={LAYOUTS[look]}>
          {all.map((option) => (
            <li key={option.value} className={option.indent ? 'pl-7' : undefined}>
              {look === 'list' ? (
                <Checkbox
                  name={name}
                  checked={selected.includes(option.value)}
                  onChange={() => onToggle(name, option.value)}
                >
                  <OptionFace look={look} option={option} />
                </Checkbox>
              ) : (
                <ChoiceTile
                  type="checkbox"
                  look={look === 'color' ? 'stacked' : 'bare'}
                  name={name}
                  checked={selected.includes(option.value)}
                  onChange={() => onToggle(name, option.value)}
                >
                  <OptionFace look={look} option={option} />
                </ChoiceTile>
              )}
            </li>
          ))}
        </ul>
      </fieldset>
    </Disclosure>
  )
}

function OptionFace({ look, option }: { look: FilterLook; option: FilterOption }) {
  const count = <span className="text-neutral-500">({option.count})</span>
  if (look === 'text') {
    return (
      <span className="rounded font-medium text-neutral-500 peer-checked:text-ink peer-checked:underline peer-checked:underline-offset-4 peer-hover:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-focus">
        {option.label} <span className="sr-only">{count}</span>
      </span>
    )
  }
  if (look === 'size') {
    return (
      <span className="grid h-11 place-items-center rounded border border-neutral-200 text-sm peer-checked:border-[1.5px] peer-checked:border-ink peer-focus-visible:outline-2 peer-focus-visible:outline-focus hover:border-ink">
        {sizeLabel(option.label)}
        <span className="sr-only"> {count}</span>
      </span>
    )
  }
  if (look === 'color') {
    return (
      <>
        <Swatch
          color={option.value}
          className="size-7 rounded-full peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-focus"
        />
        <span>
          {option.label} <span className="sr-only">{count}</span>
        </span>
      </>
    )
  }
  return (
    <span>
      {option.label} {count}
    </span>
  )
}

/** Giá trị đang chọn luôn hiện, kể cả khi facet không còn đếm được nó, để khách bỏ chọn được. */
function withSelected(
  options: FilterOption[],
  selected: string[],
  nameOf: (value: string) => string,
): FilterOption[] {
  const missing = selected
    .filter((value) => !options.some((option) => option.value === value))
    .map((value) => ({ value, label: nameOf(value), count: 0 }))
  return [...options, ...missing]
}
