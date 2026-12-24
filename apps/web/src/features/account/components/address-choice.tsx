import type { Address } from '@/features/account/api/addresses-api.ts'
import { formatAddress } from '@/utils/format-address.ts'

/** Chọn một địa chỉ giao hàng trong sổ địa chỉ (WEB-10). */
export function AddressChoice({
  addresses,
  selected,
  onSelect,
}: {
  addresses: Address[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Địa chỉ giao hàng</legend>
      {addresses.map((address) => (
        <label
          key={address.id}
          className="flex cursor-pointer gap-3 rounded border border-neutral-300 p-3 has-checked:border-neutral-900"
        >
          <input
            type="radio"
            name="address"
            value={address.id}
            checked={address.id === selected}
            onChange={() => onSelect(address.id)}
            aria-label={`${address.recipientName}, ${address.street}`}
          />
          <span className="text-sm">
            <span className="font-medium">
              {address.recipientName} · {address.phone}
            </span>
            {address.isDefault && <span className="ml-2 text-neutral-600">(Mặc định)</span>}
            <br />
            {formatAddress(address)}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
