import { Radio } from '@/components/forms/radio.tsx'
import { SORT_OPTIONS } from '@/utils/labels.ts'

/** Các ô chọn trong tấm bộ lọc ở màn hẹp. */
export function SortRadios({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-4 font-medium">Sắp xếp theo</legend>
      {SORT_OPTIONS.map((option) => (
        <Radio
          key={option.value}
          name="sort"
          checked={option.value === value}
          onChange={() => onChange(option.value)}
        >
          {option.label}
        </Radio>
      ))}
    </fieldset>
  )
}
