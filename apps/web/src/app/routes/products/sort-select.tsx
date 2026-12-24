import { SORT_OPTIONS } from '@/utils/labels.ts'

export interface SortSelectProps {
  value: string
  onChange: (value: string) => void
}

/** Một dòng trên thanh công cụ ở màn rộng. */
export function SortSelect({ value, onChange }: SortSelectProps) {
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
