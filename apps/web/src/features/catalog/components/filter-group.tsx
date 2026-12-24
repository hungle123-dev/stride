import { Disclosure } from '@/components/ui/disclosure.tsx'
import type { MultiKey } from '@/features/catalog/utils/listing-params.ts'

export interface FilterOption {
  value: string
  label: string
  count: number
}

/** Cách hiện lựa chọn: danh sách ô tích, lưới ô size, hay chấm màu. */
export type FilterLook = 'list' | 'size' | 'color'

interface FilterGroupProps {
  title: string
  name: MultiKey
  options: FilterOption[]
  selected: string[]
  look: FilterLook
  onToggle: (key: MultiKey, value: string) => void
}

// Ô tích thật nằm trong nhãn. Với size và màu nó trong suốt và phủ kín ô hiển thị (không thu về
// 1 px kiểu `sr-only`), để bấm vào đâu trên ô cũng trúng chính nó; phần hiện ra đổi theo `peer`
const LABELS: Record<FilterLook, string> = {
  list: 'flex cursor-pointer items-center gap-3',
  size: 'relative block cursor-pointer',
  color: 'relative flex cursor-pointer flex-col items-center gap-1 text-xs',
}

const HIDDEN_INPUT = 'peer absolute inset-0 size-full cursor-pointer appearance-none opacity-0'

const LAYOUTS: Record<FilterLook, string> = {
  list: 'space-y-3',
  size: 'grid grid-cols-3 gap-2',
  color: 'grid grid-cols-3 gap-x-2 gap-y-4',
}

// Màu của chấm theo mã màu của API (COLOR_LABELS); MULTI là vòng nhiều màu
const SWATCHES: Record<string, string> = {
  BLACK: '#111111',
  WHITE: '#ffffff',
  GREY: '#8d8d8f',
  RED: '#d30005',
  BLUE: '#1151ff',
  GREEN: '#007d48',
  YELLOW: '#fedf35',
  ORANGE: '#f27a1a',
  PINK: '#f4a0c0',
  PURPLE: '#7d3fc2',
  BROWN: '#7b4b2a',
  MULTI: 'conic-gradient(#d30005, #fedf35, #007d48, #1151ff, #7d3fc2, #d30005)',
}

/** Một nhóm bộ lọc gập được; tiêu đề ghi số lựa chọn đang bật. */
export function FilterGroup({ title, name, options, selected, look, onToggle }: FilterGroupProps) {
  const all = withSelected(options, selected)
  if (all.length === 0) return null
  return (
    <Disclosure title={title} count={selected.length}>
      <fieldset>
        <legend className="sr-only">{title}</legend>
        <ul className={LAYOUTS[look]}>
          {all.map((option) => (
            <li key={option.value}>
              <label className={LABELS[look]}>
                <input
                  type="checkbox"
                  name={name}
                  checked={selected.includes(option.value)}
                  onChange={() => onToggle(name, option.value)}
                  className={look === 'list' ? 'size-5 accent-ink' : HIDDEN_INPUT}
                />
                <OptionFace look={look} option={option} />
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </Disclosure>
  )
}

function OptionFace({ look, option }: { look: FilterLook; option: FilterOption }) {
  const count = <span className="text-neutral-500">({option.count})</span>
  if (look === 'size') {
    return (
      <span className="grid h-11 place-items-center rounded border border-neutral-200 text-sm peer-checked:border-[1.5px] peer-checked:border-ink peer-focus-visible:outline-2 peer-focus-visible:outline-focus hover:border-ink">
        {option.label}
        <span className="sr-only"> {count}</span>
      </span>
    )
  }
  if (look === 'color') {
    return (
      <>
        <span
          aria-hidden="true"
          className="size-7 rounded-full border border-neutral-300 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-focus"
          style={{ background: SWATCHES[option.value] ?? '#e5e5e5' }}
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
function withSelected(options: FilterOption[], selected: string[]): FilterOption[] {
  const missing = selected
    .filter((value) => !options.some((option) => option.value === value))
    .map((value) => ({ value, label: value, count: 0 }))
  return [...options, ...missing]
}
