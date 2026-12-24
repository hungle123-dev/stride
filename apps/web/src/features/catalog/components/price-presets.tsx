import { Radio } from '@/components/forms/radio.tsx'

// Các mức giá của mock; `maxPrice` của API là tính cả chính nó nên trừ 1 đồng
const PRESETS = [
  { label: 'Tất cả', minPrice: '', maxPrice: '' },
  { label: 'Dưới 1 triệu', minPrice: '', maxPrice: '999999' },
  { label: '1 đến dưới 2,5 triệu', minPrice: '1000000', maxPrice: '2499999' },
  { label: 'Từ 2,5 triệu', minPrice: '2500000', maxPrice: '' },
]

export function PricePresets({
  params,
  onSet,
}: {
  params: URLSearchParams
  onSet: (changes: Record<string, string>) => void
}) {
  const min = params.get('minPrice') ?? ''
  const max = params.get('maxPrice') ?? ''
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Mức giá</legend>
      {PRESETS.map(({ label, minPrice, maxPrice }) => (
        <Radio
          key={label}
          name="price-preset"
          checked={min === minPrice && max === maxPrice}
          onChange={() => onSet({ minPrice, maxPrice })}
        >
          {label}
        </Radio>
      ))}
    </fieldset>
  )
}
