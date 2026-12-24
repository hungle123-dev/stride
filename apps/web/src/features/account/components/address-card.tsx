import { Button } from '@/components/ui/button.tsx'
import { Tag } from '@/components/ui/tag.tsx'
import type { Address } from '@/features/account/api/addresses-api.ts'
import { formatAddress } from '@/utils/format-address.ts'

interface AddressCardProps {
  address: Address
  busy: boolean
  onEdit: () => void
  onMakeDefault: () => void
  onDelete: () => void
}

export function AddressCard({ address, busy, onEdit, onMakeDefault, onDelete }: AddressCardProps) {
  const { recipientName, phone, isDefault } = address
  return (
    <li className="flex flex-col gap-3 rounded border border-neutral-200 p-4 sm:flex-row sm:justify-between">
      <div className="space-y-1 text-sm">
        <p className="font-medium">
          {recipientName} · {phone}
          {isDefault && (
            <>
              {' '}
              <Tag tone="dark">Mặc định</Tag>
            </>
          )}
        </p>
        <p className="text-neutral-600">{formatAddress(address)}</p>
      </div>
      <div className="flex shrink-0 gap-3">
        <Button variant="link" onClick={onEdit}>
          Sửa<span className="sr-only"> địa chỉ của {recipientName}</span>
        </Button>
        {!isDefault && (
          <Button variant="link" disabled={busy} onClick={onMakeDefault}>
            Đặt làm mặc định<span className="sr-only"> cho địa chỉ của {recipientName}</span>
          </Button>
        )}
        <Button variant="danger-link" disabled={busy} onClick={onDelete}>
          Xoá<span className="sr-only"> địa chỉ của {recipientName}</span>
        </Button>
      </div>
    </li>
  )
}
