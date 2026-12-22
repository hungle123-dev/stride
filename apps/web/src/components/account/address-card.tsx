import type { Address } from '../../api/addresses.ts'

interface AddressCardProps {
  address: Address
  busy: boolean
  onEdit: () => void
  onMakeDefault: () => void
  onDelete: () => void
}

export function AddressCard({ address, busy, onEdit, onMakeDefault, onDelete }: AddressCardProps) {
  const { recipientName, phone, street, ward, district, province, isDefault } = address
  return (
    <li className="flex flex-col gap-3 rounded border border-neutral-200 p-4 sm:flex-row sm:justify-between">
      <div className="space-y-1 text-sm">
        <p className="font-medium">
          {recipientName} · {phone}
          {isDefault && (
            <span className="ml-2 rounded bg-black px-2 py-0.5 text-xs text-white">Mặc định</span>
          )}
        </p>
        <p className="text-neutral-600">{[street, ward, district, province].join(', ')}</p>
      </div>
      <div className="flex shrink-0 gap-3 text-sm">
        <button type="button" className="underline" onClick={onEdit}>
          Sửa<span className="sr-only"> địa chỉ của {recipientName}</span>
        </button>
        {!isDefault && (
          <button type="button" className="underline" disabled={busy} onClick={onMakeDefault}>
            Đặt làm mặc định<span className="sr-only"> cho địa chỉ của {recipientName}</span>
          </button>
        )}
        <button type="button" className="text-red-700 underline" disabled={busy} onClick={onDelete}>
          Xoá<span className="sr-only"> địa chỉ của {recipientName}</span>
        </button>
      </div>
    </li>
  )
}
