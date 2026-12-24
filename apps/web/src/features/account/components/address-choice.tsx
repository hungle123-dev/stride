import { Tag } from '@/components/display/tag.tsx'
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
    <fieldset className="space-y-3">
      <legend className="sr-only">Địa chỉ giao hàng</legend>
      {addresses.map((address) => (
        <label
          key={address.id}
          className="flex cursor-pointer gap-4 rounded-lg border border-neutral-300 p-6 hover:border-ink has-checked:border-[1.5px] has-checked:border-ink"
        >
          <input
            type="radio"
            name="address"
            value={address.id}
            checked={address.id === selected}
            onChange={() => onSelect(address.id)}
            aria-label={`${address.recipientName}, ${address.street}`}
            className="mt-1 size-4 accent-ink"
          />
          <span className="space-y-1">
            <span className="flex flex-wrap items-center gap-2 font-medium">
              {address.recipientName} · {address.phone}
              {address.isDefault && <Tag>Mặc định</Tag>}
            </span>
            <span className="block text-neutral-500">{formatAddress(address)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
