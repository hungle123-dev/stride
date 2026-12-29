import { Select } from '@/components/forms/select.tsx'
import { CARRIER_LABELS } from '@/utils/labels.ts'

/** Ô chọn hãng vận chuyển của form giao hàng và form sửa mã. */
export function CarrierSelect(props: {
  defaultValue?: string | undefined
  error?: string | undefined
}) {
  const { defaultValue, error } = props
  return (
    <Select name="carrier" label="Hãng vận chuyển" defaultValue={defaultValue ?? ''} error={error}>
      <option value="" disabled>
        Chọn hãng
      </option>
      {Object.entries(CARRIER_LABELS).map(([code, name]) => (
        <option key={code} value={code}>
          {name}
        </option>
      ))}
    </Select>
  )
}
