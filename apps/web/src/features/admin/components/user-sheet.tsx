import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import type { Notice } from '@/components/feedback/notice-text.tsx'
import { Select } from '@/components/forms/select.tsx'
import { Switch } from '@/components/forms/switch.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import type { AdminUser, AdminUserPatch } from '@/features/admin/api/admin-users-api.ts'
import { useChangeUser } from '@/features/admin/api/use-admin-users.ts'
import { ROLE_LABELS } from '@/features/admin/utils/role-labels.ts'
import type { ApiError } from '@/lib/api-client.ts'
import { readText } from '@/utils/form-data.ts'
import { messageFor } from '@/utils/message-for.ts'

interface UserSheetProps {
  user: AdminUser
  onNotice: (notice: Notice) => void
  onClose: () => void
}

/** Chỉ gửi trường đã đổi; không đổi gì thì không gọi API. */
function readPatch(user: AdminUser, data: FormData): AdminUserPatch {
  const role = readText(data, 'role') as AdminUser['role']
  const isLocked = data.has('isLocked')
  return {
    ...(role !== user.role && { role }),
    ...(isLocked !== user.isLocked && { isLocked }),
  }
}

/** Đổi vai trò, khoá hay mở một tài khoản. */
export function UserSheet({ user, onNotice, onClose }: UserSheetProps) {
  const change = useChangeUser()
  const [error, setError] = useState<string>()

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const patch = readPatch(user, new FormData(event.currentTarget))
    onNotice(null)
    if (Object.keys(patch).length === 0) return onClose()
    try {
      await change.mutateAsync({ id: user.id, patch })
      onNotice({ tone: 'success', text: `Đã cập nhật ${user.email}.` })
      onClose()
    } catch (failure) {
      // Server nói rõ vì sao từ chối: chưa xác minh email, hay là quản trị cuối cùng
      const messages = { FORBIDDEN: (refusal: ApiError) => refusal.detail ?? refusal.message }
      setError(messageFor(failure, messages, 'Không đổi được, hãy thử lại.'))
    }
  }

  return (
    <Sheet
      title="Tài khoản"
      onClose={onClose}
      footer={
        <Button type="submit" form="user-form" className="w-full" disabled={change.isPending}>
          Lưu thay đổi
        </Button>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-5 py-5">
        <p>
          <span className="block font-semibold">{user.fullName}</span>
          <span className="text-sm text-neutral-500">{user.email}</span>
        </p>
        <FormAlert message={error} />
        <Select label="Vai trò" name="role" defaultValue={user.role}>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Switch name="isLocked" defaultChecked={user.isLocked}>
          Khoá tài khoản
        </Switch>
        <p className="text-sm text-neutral-500">
          Tài khoản bị khoá sẽ bị đăng xuất mọi thiết bị và không đăng nhập được.
        </p>
      </form>
    </Sheet>
  )
}
