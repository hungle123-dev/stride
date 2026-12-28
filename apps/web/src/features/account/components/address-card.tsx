import { Button } from '@/components/actions/button.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { Address } from '@/features/account/api/addresses-api.ts'
import { formatAddress } from '@/utils/format-address.ts'

interface AddressCardProps {
  address: Address
  busy: boolean
  /** Vừa đóng form sửa địa chỉ này: trả focus về nút "Sửa". */
  focusEdit: boolean
  onEdit: () => void
  onMakeDefault: () => void
  onDelete: () => void
}

export function AddressCard(props: AddressCardProps) {
  const { address, busy, focusEdit, onEdit, onMakeDefault, onDelete } = props
  const { recipientName, phone, isDefault } = address
  const border = isDefault ? 'border-[1.5px] border-ink' : 'border border-neutral-200'
  return (
    <li className={`flex flex-col gap-1 rounded-xl p-6 ${border}`}>
      <h2 className="flex items-center justify-between gap-2 font-semibold">
        {recipientName}
        {isDefault && <Tag tone="plain">Mặc định</Tag>}
      </h2>
      <p className="text-neutral-500">{phone}</p>
      <p className="text-neutral-500">{formatAddress(address)}</p>
      <div className="mt-4 flex flex-wrap gap-4">
        <Button variant="link" autoFocus={focusEdit} onClick={onEdit}>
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
