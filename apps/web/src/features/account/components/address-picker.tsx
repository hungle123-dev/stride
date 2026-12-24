import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import type { Address } from '@/features/account/api/addresses-api.ts'
import { useAddressMutations } from '@/features/account/api/use-addresses.ts'
import { AddressChoice } from './address-choice.tsx'
import { AddressForm } from './address-form.tsx'

/**
 * Bước chọn địa chỉ giao khi thanh toán: chọn trong sổ, hoặc thêm địa chỉ mới ngay tại trang
 * (FR-AUTH-06). Sổ trống thì mở sẵn form, vì không còn gì để chọn.
 */
export function AddressPicker({
  addresses,
  selected,
  onSelect,
}: {
  addresses: Address[]
  selected: string | null
  onSelect: (id: string) => void
}) {
  const [adding, setAdding] = useState(addresses.length === 0)
  const { create } = useAddressMutations()
  return (
    <div className="space-y-4">
      {addresses.length > 0 && (
        <AddressChoice addresses={addresses} selected={selected} onSelect={onSelect} />
      )}
      {adding ? (
        <AddressForm
          allowDefault
          onSave={(input) =>
            create.mutateAsync(input).then((address) => {
              onSelect(address.id)
              setAdding(false)
            })
          }
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button variant="link" onClick={() => setAdding(true)}>
          Thêm địa chỉ mới
        </Button>
      )}
    </div>
  )
}
