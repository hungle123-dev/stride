import { useState } from 'react'
import { Link } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import type { AdminUser } from '@/features/admin/api/admin-users-api.ts'
import { UserSheet } from '@/features/admin/components/user-sheet.tsx'
import { ROLE_LABELS } from '@/features/admin/utils/role-labels.ts'
import { useSession } from '@/features/auth/index.ts'

interface UsersTableProps {
  users: AdminUser[]
  onNotice: (notice: Notice) => void
}

/** Tài khoản, vai trò và khoá (FR-ADM-14). Dòng của chính mình chỉ xem. */
export function UsersTable({ users, onNotice }: UsersTableProps) {
  const selfId = useSession().user?.id
  const [editing, setEditing] = useState<AdminUser | null>(null)
  return (
    <>
      <DataTable
        mobileRows
        columns={[
          { label: 'Tài khoản' },
          { label: 'Vai trò' },
          { label: 'Đơn' },
          { label: 'Trạng thái' },
          { label: 'Thao tác', srOnly: true },
        ]}
      >
        {users.map((user) => (
          <UserRow
            key={user.id}
            user={user}
            {...(user.id !== selfId && { onEdit: () => setEditing(user) })}
          />
        ))}
      </DataTable>
      {editing && <UserSheet user={editing} onNotice={onNotice} onClose={() => setEditing(null)} />}
    </>
  )
}

function UserRow({ user, onEdit }: { user: AdminUser; onEdit?: () => void }) {
  return (
    <tr>
      <td data-layout="primary" data-title="Tài khoản">
        <span className="font-medium">{user.fullName}</span>
        <span className="block text-xs text-neutral-500">{user.email}</span>
      </td>
      <td data-title="Vai trò">
        <Tag tone={user.role === 'CUSTOMER' ? 'plain' : 'info'}>{ROLE_LABELS[user.role]}</Tag>
      </td>
      <td data-title="Đơn">
        {user.orderCount > 0 ? (
          <Link to={`/admin/don-hang?q=${encodeURIComponent(user.email)}`} className="underline">
            {user.orderCount} đơn
          </Link>
        ) : (
          '0'
        )}
      </td>
      <td data-title="Trạng thái">
        {user.isLocked ? <Tag tone="danger">Đã khoá</Tag> : <Tag tone="positive">Hoạt động</Tag>}
      </td>
      <td data-layout="actions" className="text-right">
        {onEdit && (
          <TextButton
            className="inline-flex items-center gap-1.5"
            aria-label={`Sửa ${user.email}`}
            onClick={onEdit}
          >
            <Icon name="edit" className="size-4" /> Sửa
          </TextButton>
        )}
      </td>
    </tr>
  )
}
