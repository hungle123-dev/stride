import { SORT_OPTIONS } from '@/utils/labels.ts'

interface SortProps {
  value: string
  onChange: (value: string) => void
}

/** Một dòng trên thanh công cụ ở màn rộng. */
export function SortSelect({ value, onChange }: SortProps) {
  return (
    <label className="flex items-center gap-2 font-medium">
      Sắp xếp theo
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 cursor-pointer bg-transparent font-medium"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Các ô chọn trong tấm bộ lọc ở màn hẹp. */
export function SortRadios({ value, onChange }: SortProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-4 font-medium">Sắp xếp theo</legend>
      {SORT_OPTIONS.map((option) => (
        <label key={option.value} className="flex cursor-pointer items-center gap-3">
          <input
            type="radio"
            name="sort"
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="size-5 accent-ink"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
