import { useState, type FormEvent, type ReactNode } from 'react'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useAddresses } from '@/features/account/index.ts'
import {
  ChangePasswordForm,
  DeviceList,
  useSession,
  useUpdateName,
  VerifyEmailNotice,
} from '@/features/auth/index.ts'
import { useOrders } from '@/features/orders/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formatAddress } from '@/utils/format-address.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

/** Tổng quan tài khoản: `/tai-khoan` — hồ sơ, đơn gần nhất, địa chỉ mặc định. */
export function AccountPage() {
  const { user } = useSession()
  if (user === null) return null
  return (
    <section className="space-y-4">
      <title>Tài khoản | Stride</title>
      <h1 className="pb-4 text-4xl font-semibold">Chào {user.fullName}</h1>
      {!user.emailVerified && <VerifyEmailNotice email={user.email} />}
      <Profile fullName={user.fullName} email={user.email} />
      <LatestOrder />
      <DefaultAddress />
      {/* Ít dùng nên gập lại, để hồ sơ, đơn và địa chỉ nằm trong một màn hình */}
      <Card>
        <Disclosure title="Đổi mật khẩu" open={false}>
          <ChangePasswordForm />
        </Disclosure>
        <div className="pt-6">
          <Disclosure title="Thiết bị đang đăng nhập" open={false}>
            <DeviceList />
          </Disclosure>
        </div>
      </Card>
    </section>
  )
}

function Block({ title, action, children }: BlockProps) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      <div className="mt-2 text-sm">{children}</div>
    </Card>
  )
}

interface BlockProps {
  title: string
  action: ReactNode
  children: ReactNode
}

function Profile({ fullName, email }: { fullName: string; email: string }) {
  const [editing, setEditing] = useState(false)
  const update = useUpdateName()
  const [missing, setMissing] = useState(false)
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = readText(new FormData(event.currentTarget), 'fullName').trim()
    setMissing(name === '')
    if (name !== '') update.mutate(name, { onSuccess: () => setEditing(false) })
  }
  return (
    <Block
      title="Hồ sơ cá nhân"
      action={
        !editing && (
          <Button variant="link" onClick={() => setEditing(true)}>
            Sửa
          </Button>
        )
      }
    >
      {editing ? (
        <form onSubmit={save} className="max-w-md space-y-3">
          <FormAlert message={update.isError ? 'Không lưu được. Hãy thử lại.' : undefined} />
          <TextField
            name="fullName"
            label="Họ tên"
            defaultValue={fullName}
            error={missing ? 'Nhập họ tên.' : undefined}
          />
          <div className="flex gap-3">
            <Button type="submit" disabled={update.isPending}>
              Lưu
            </Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              Huỷ
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p>{fullName}</p>
          <p>{email}</p>
        </>
      )}
    </Block>
  )
}

function LatestOrder() {
  const orders = useOrders(1)
  const order = orders.data?.data[0]
  return (
    <Block
      title="Đơn gần nhất"
      action={
        <ButtonLink to="/tai-khoan/don-hang" variant="link">
          Tất cả đơn
        </ButtonLink>
      }
    >
      {orders.isError && <p>Không tải được đơn hàng.</p>}
      {orders.data && !order && <p className="text-neutral-500">Chưa có đơn hàng.</p>}
      {order && (
        <p>
          <ButtonLink to={`/tai-khoan/don-hang/${order.code}`} variant="link">
            {order.code}
          </ButtonLink>{' '}
          · {ORDER_STATUS_LABELS[order.status]} · {formatVnd(order.total)} ·{' '}
          {formatDateTime(order.createdAt)}
        </p>
      )}
    </Block>
  )
}

function DefaultAddress() {
  const addresses = useAddresses()
  const address = addresses.data?.find((item) => item.isDefault) ?? addresses.data?.[0]
  return (
    <Block
      title="Địa chỉ giao hàng"
      action={
        <ButtonLink to="/tai-khoan/dia-chi" variant="link">
          Sửa
        </ButtonLink>
      }
    >
      {addresses.isError && <p>Không tải được sổ địa chỉ.</p>}
      {addresses.data && !address && <p className="text-neutral-500">Chưa có địa chỉ.</p>}
      {address && (
        <p>
          {address.recipientName} · {formatAddress(address)}
        </p>
      )}
    </Block>
  )
}
