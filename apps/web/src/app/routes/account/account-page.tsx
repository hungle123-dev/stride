import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useAddresses } from '@/features/account/index.ts'
import {
  ChangePasswordForm,
  DeleteAccountForm,
  DeviceList,
  TWO_FACTOR_SETUP_PATH,
  TwoFactorSettings,
  useSession,
  useUpdateName,
  VerifyEmailNotice,
} from '@/features/auth/index.ts'
import { useOrders } from '@/features/orders/index.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { NO_ERRORS } from '@/utils/form-errors.ts'
import { formatAddress } from '@/utils/format-address.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { ORDER_STATUS_LABELS } from '@/utils/labels.ts'

/** Tổng quan tài khoản: `/tai-khoan` — hồ sơ, đơn gần nhất, địa chỉ mặc định. */
export function AccountPage() {
  const { user } = useSession()
  const { pathname, hash } = useLocation()
  if (user === null) return null
  // Trang quản trị đưa nhân viên chưa bật tới đây. Dựa vào địa chỉ chứ không vào trạng thái, để
  // bật xong khung không đổi chỗ và mã dự phòng còn trên màn hình
  const settingUp = user.role !== 'CUSTOMER' && pathname + hash === TWO_FACTOR_SETUP_PATH
  return (
    <section className="space-y-4">
      <title>Tài khoản | Stride</title>
      <h1 className="pb-4 text-4xl font-semibold wrap-anywhere">Chào {user.fullName}</h1>
      {settingUp && (
        <Block
          title="Bật xác thực hai lớp"
          action={
            <Link to="/admin" className="shrink-0 text-sm underline underline-offset-4">
              Vào trang quản trị
            </Link>
          }
        >
          <p className="mb-4">Nhân viên phải bật xác thực hai lớp mới vào được trang quản trị.</p>
          <TwoFactorSettings />
        </Block>
      )}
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
        {user.role !== 'CUSTOMER' && !settingUp && (
          <div className="pt-6">
            <Disclosure title="Xác thực hai lớp" open={false}>
              <TwoFactorSettings />
            </Disclosure>
          </div>
        )}
        {user.role === 'CUSTOMER' && (
          <div className="pt-6">
            <Disclosure title="Xoá tài khoản" open={false}>
              <DeleteAccountForm />
            </Disclosure>
          </div>
        )}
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
  // Đóng form thì trả focus về nút "Sửa"
  const [closed, setClosed] = useState(false)
  const { formRef, errors, setErrors, saving, submit } = useFormSubmit(update.mutateAsync)
  const close = () => {
    setErrors(NO_ERRORS)
    setClosed(true)
    setEditing(false)
  }
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = readText(new FormData(event.currentTarget), 'fullName').trim()
    if (name === '') return setErrors({ fields: { fullName: 'Nhập họ tên.' } })
    if (await submit(name)) close()
  }
  return (
    <Block
      title="Hồ sơ cá nhân"
      action={
        !editing && (
          <Button variant="link" autoFocus={closed} onClick={() => setEditing(true)}>
            Sửa
          </Button>
        )
      }
    >
      {editing ? (
        <form ref={formRef} onSubmit={(event) => void save(event)} className="max-w-md space-y-3">
          <FormAlert message={errors.form} />
          <TextField
            name="fullName"
            label="Họ tên"
            autoFocus
            maxLength={100}
            defaultValue={fullName}
            error={errors.fields['fullName']}
          />
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              Lưu
            </Button>
            <Button variant="secondary" onClick={close}>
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
