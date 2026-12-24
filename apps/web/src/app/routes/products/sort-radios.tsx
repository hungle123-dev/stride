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
