import { Tag } from '@/components/display/tag.tsx'
import { ChoiceCard } from '@/components/forms/choice-card.tsx'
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
        <ChoiceCard
          key={address.id}
          name="address"
          value={address.id}
          checked={address.id === selected}
          onChange={() => onSelect(address.id)}
          aria-label={`${address.recipientName}, ${address.street}`}
        >
          <span className="space-y-1">
            <span className="flex flex-wrap items-center gap-2 font-medium">
              {address.recipientName} · {address.phone}
              {address.isDefault && <Tag>Mặc định</Tag>}
            </span>
            <span className="block text-neutral-500">{formatAddress(address)}</span>
          </span>
        </ChoiceCard>
      ))}
    </fieldset>
  )
}
