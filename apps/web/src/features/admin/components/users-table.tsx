import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import type { AdminUser, AdminUserPatch } from '@/features/admin/api/admin-users-api.ts'
import { useChangeUser } from '@/features/admin/api/use-admin-users.ts'
import { ROLE_LABELS } from '@/features/admin/utils/role-labels.ts'
import { useSession } from '@/features/auth/index.ts'
import { messageFor } from '@/utils/message-for.ts'

interface UsersTableProps {
  users: AdminUser[]
  onNotice: (notice: Notice) => void
}

/** Tài khoản, vai trò và khoá (FR-ADM-14). Dòng của chính mình chỉ xem. */
export function UsersTable({ users, onNotice }: UsersTableProps) {
  return (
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
        <UserRow key={user.id} user={user} onNotice={onNotice} />
      ))}
    </DataTable>
  )
}

/** Câu hỏi trước khi đổi: chọn nhầm trong danh sách vai trò là trao quyền nhầm người. */
function confirmText(user: AdminUser, { role, isLocked }: AdminUserPatch) {
  if (role !== undefined) {
    return {
      title: 'Đổi vai trò?',
      description: `${user.email} sẽ là "${ROLE_LABELS[role]}".`,
      action: 'Đổi vai trò',
    }
  }
  return isLocked
    ? {
        title: 'Khoá tài khoản?',
        description: `${user.email} bị đăng xuất mọi thiết bị và không đăng nhập được.`,
        action: 'Khoá',
      }
    : { title: 'Mở khoá?', description: `${user.email} đăng nhập lại được.`, action: 'Mở khoá' }
}

/** Gửi thay đổi và báo kết quả ở đầu trang. */
function useApplyChange(user: AdminUser, onNotice: (notice: Notice) => void) {
  const change = useChangeUser()
  const apply = async (patch: AdminUserPatch) => {
    onNotice(null)
    try {
      await change.mutateAsync({ id: user.id, patch })
      onNotice({ tone: 'success', text: `Đã cập nhật ${user.email}.` })
    } catch (error) {
      onNotice({ tone: 'error', text: messageFor(error, {}, 'Không đổi được, hãy thử lại.') })
    }
  }
  return { change, apply }
}

function UserRow({ user, onNotice }: { user: AdminUser; onNotice: (notice: Notice) => void }) {
  const { change, apply } = useApplyChange(user, onNotice)
  const isSelf = useSession().user?.id === user.id
  const [pending, setPending] = useState<AdminUserPatch | null>(null)

  return (
    <tr>
      <td data-layout="full" data-title="Tài khoản">
        {user.fullName}
        <span className="block text-xs text-neutral-500">{user.email}</span>
      </td>
      <td data-layout="full" data-title="Vai trò">
        {isSelf ? (
          ROLE_LABELS[user.role]
        ) : (
          <RoleSelect user={user} disabled={change.isPending} onPick={setPending} />
        )}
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
        {!isSelf && (
          <Button
            variant="secondary"
            size="sm"
            disabled={change.isPending}
            aria-label={`${user.isLocked ? 'Mở khoá' : 'Khoá'} ${user.email}`}
            onClick={() => setPending({ isLocked: !user.isLocked })}
          >
            {user.isLocked ? 'Mở khoá' : 'Khoá'}
          </Button>
        )}
        {pending && (
          <ConfirmDialog
            {...confirmText(user, pending)}
            destructive={pending.isLocked === true}
            onClose={() => setPending(null)}
            onConfirm={() => void apply(pending)}
          />
        )}
      </td>
    </tr>
  )
}

function RoleSelect({
  user,
  disabled,
  onPick,
}: {
  user: AdminUser
  disabled: boolean
  onPick: (patch: AdminUserPatch) => void
}) {
  return (
    <InlineSelect
      label={`Vai trò của ${user.email}`}
      value={user.role}
      disabled={disabled}
      onChange={(event) => onPick({ role: event.target.value as AdminUser['role'] })}
    >
      {Object.entries(ROLE_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </InlineSelect>
  )
}
