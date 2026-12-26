import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import { useDropMutations, type AdminDrop } from '@/features/admin/api/admin-drops-api.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { DropSheet } from './drop-sheet.tsx'

export function DropTable({ drops }: { drops: AdminDrop[] }) {
  const { remove } = useDropMutations()
  const now = useNow(60_000)
  const [editing, setEditing] = useState<AdminDrop | null>(null)
  const [removing, setRemoving] = useState<AdminDrop | null>(null)
  return (
    <div className="space-y-3">
      <FormAlert message={remove.isError ? 'Không xoá được: đợt có thể đã mở.' : undefined} />
      <DataTable
        mobileRows
        columns={[
          { label: 'Phối màu' },
          { label: 'Mở bán' },
          { label: 'Đóng' },
          { label: 'Còn trong kho' },
          { label: 'Đơn' },
          { label: 'Trạng thái' },
          { label: 'Thao tác', srOnly: true },
        ]}
      >
        {drops.map((drop) => (
          <DropRow
            key={drop.id}
            drop={drop}
            now={now}
            onEdit={() => setEditing(drop)}
            onRemove={() => setRemoving(drop)}
          />
        ))}
      </DataTable>
      {editing && <DropSheet drop={editing} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog
          title="Xoá đợt mở bán"
          description={`Xoá đợt của ${removing.colorway.productName} (${removing.colorway.styleCode})?`}
          action="Xoá đợt"
          destructive
          onClose={() => setRemoving(null)}
          onConfirm={() => remove.mutate(removing.id)}
        />
      )}
    </div>
  )
}

interface DropRowProps {
  drop: AdminDrop
  now: number
  onEdit: () => void
  onRemove: () => void
}

function DropRow({ drop, now, onEdit, onRemove }: DropRowProps) {
  const { productName, name, styleCode } = drop.colorway
  const opened = Date.parse(drop.opensAt) <= now
  const ended = Date.parse(drop.endsAt) <= now
  const [tone, label] = ended
    ? (['plain', 'Đã đóng'] as const)
    : opened
      ? (['positive', 'Đang mở'] as const)
      : (['warning', 'Chưa mở'] as const)
  return (
    <tr>
      <td data-layout="primary" data-title="Phối màu" className="font-medium">
        {productName}
        <span className="block text-sm font-normal text-neutral-500">
          {name} · {styleCode}
        </span>
      </td>
      <td data-title="Mở bán">{formatDateTime(drop.opensAt)}</td>
      <td data-title="Đóng">{formatDateTime(drop.endsAt)}</td>
      <td data-title="Còn trong kho">{drop.stock}</td>
      <td data-title="Đơn">{drop.orderCount}</td>
      <td data-layout="full" data-title="Trạng thái">
        <Tag tone={tone}>{label}</Tag>
      </td>
      <td data-layout="actions" className="text-right whitespace-nowrap">
        {!ended && (
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Đổi giờ đợt ${styleCode}`}
            onClick={onEdit}
          >
            Đổi giờ
          </Button>
        )}
        {!opened && (
          <Button
            variant="secondary"
            size="sm"
            className="ml-2"
            aria-label={`Xoá đợt ${styleCode}`}
            onClick={onRemove}
          >
            Xoá
          </Button>
        )}
      </td>
    </tr>
  )
}
