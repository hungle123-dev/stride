import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { usePromoMutations, type PromoCode } from '@/features/admin/api/admin-promo-api.ts'
import { useNow } from '@/hooks/use-now.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { PromoCodeSheet } from './promo-code-form.tsx'

export function PromoCodeTable({ codes }: { codes: PromoCode[] }) {
  const { setActive } = usePromoMutations()
  const now = useNow(60_000)
  const [editing, setEditing] = useState<PromoCode | null>(null)
  return (
    <div className="space-y-3">
      <FormAlert message={setActive.isError ? 'Không đổi được, hãy thử lại.' : undefined} />
      <DataTable
        mobileRows
        columns={[
          { label: 'Mã' },
          { label: 'Giảm' },
          { label: 'Đã dùng' },
          { label: 'Hết hạn' },
          { label: 'Trạng thái' },
          { label: 'Thao tác', srOnly: true },
        ]}
      >
        {codes.map((code) => (
          <PromoRow
            key={code.id}
            code={code}
            now={now}
            busy={setActive.isPending}
            onEdit={() => setEditing(code)}
            onToggle={() =>
              setActive.mutate({ id: code.id, version: code.version, isActive: !code.isActive })
            }
          />
        ))}
      </DataTable>
      {editing && <PromoCodeSheet promo={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function PromoRow({
  code,
  now,
  busy,
  onEdit,
  onToggle,
}: {
  code: PromoCode
  now: number
  busy: boolean
  onEdit: () => void
  onToggle: () => void
}) {
  return (
    <tr>
      <td data-layout="primary" data-title="Mã" className="font-medium">
        {code.code}
      </td>
      <td data-title="Giảm">{code.percent}%</td>
      <td data-title="Đã dùng">
        {code.usedCount}/{code.maxUses}
        {code.perUserLimit !== null && (
          <span className="block text-xs text-neutral-500">mỗi khách {code.perUserLimit}</span>
        )}
      </td>
      <td data-title="Hết hạn">{formatDateTime(code.expiresAt)}</td>
      <td data-layout="full" data-title="Trạng thái">
        <PromoState code={code} now={now} />
      </td>
      <td data-layout="actions" className="text-right whitespace-nowrap">
        <Button
          variant="secondary"
          size="sm"
          className="mr-2"
          aria-label={`Sửa mã ${code.code}`}
          onClick={onEdit}
        >
          Sửa
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          aria-label={`${code.isActive ? 'Tắt' : 'Bật'} mã ${code.code}`}
          onClick={onToggle}
        >
          {code.isActive ? 'Tắt' : 'Bật'}
        </Button>
      </td>
    </tr>
  )
}

function PromoState({ code, now }: { code: PromoCode; now: number }) {
  if (!code.isActive) return <Tag tone="plain">Đã tắt</Tag>
  if (Date.parse(code.expiresAt) <= now) return <Tag tone="warning">Hết hạn</Tag>
  if (code.usedCount >= code.maxUses) return <Tag tone="warning">Hết lượt</Tag>
  return <Tag tone="positive">Đang dùng được</Tag>
}
