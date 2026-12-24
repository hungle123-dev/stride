import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { SORT_OPTIONS } from '@/utils/labels.ts'

export interface SortSelectProps {
  value: string
  onChange: (value: string) => void
}

/** Một dòng trên thanh công cụ ở màn rộng. */
export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <InlineSelect
      label="Sắp xếp theo"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {SORT_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </InlineSelect>
  )
}
