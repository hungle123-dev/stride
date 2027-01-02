import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import {
  confirmTwoFactor,
  removeTwoFactor,
  setupTwoFactor,
  twoFactorKey,
  useTwoFactor,
  type TwoFactorSetup,
} from '../api/two-factor-api.ts'

/** FR-AUTH-16: bật, tắt xác thực hai lớp của nhân viên. */
export function TwoFactorSettings() {
  const status = useTwoFactor()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: twoFactorKey })
  // Mã dự phòng chỉ trả về một lần: giữ trên màn hình tới khi rời trang
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>()

  if (recoveryCodes) return <RecoveryCodes codes={recoveryCodes} />
  if (status.isLoadingError)
    return <p role="alert">Không tải được trạng thái. Hãy tải lại trang.</p>
  if (!status.data) return <p role="status">Đang tải…</p>
  if (status.data.enabled && status.data.required)
    return (
      <p className="text-sm">
        Đang bật. Còn {status.data.recoveryCodesLeft} mã dự phòng. Nhân viên không tắt được; đổi
        điện thoại hoặc hết mã dự phòng thì nhờ quản trị viên đặt lại.
      </p>
    )
  if (status.data.enabled)
    return <TurnOff codesLeft={status.data.recoveryCodesLeft} onDone={refresh} />
  return (
    <TurnOn
      onDone={(codes) => {
        setRecoveryCodes(codes)
        void refresh()
      }}
    />
  )
}

function TurnOn({ onDone }: { onDone: (recoveryCodes: string[]) => void }) {
  const [setup, setSetup] = useState<TwoFactorSetup>()
  const start = useFormSubmit(async (password: string) => setSetup(await setupTwoFactor(password)))
  const confirm = useFormSubmit(async (code: string) =>
    onDone((await confirmTwoFactor(code)).recoveryCodes),
  )
  const form = setup ? confirm : start
  const field = setup ? 'code' : 'currentPassword'
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await form.submit(readText(new FormData(event.currentTarget), field).trim())
  }
  return (
    <form ref={form.formRef} onSubmit={submit} className="max-w-md space-y-3 text-sm" noValidate>
      <FormAlert message={form.errors.form} />
      {setup ? (
        <>
          <p>Thêm tài khoản vào ứng dụng xác thực (Google Authenticator, Authy…) bằng khoá này:</p>
          <p className="font-mono text-base break-all">{setup.secret}</p>
          <a href={setup.otpauthUrl} className="underline">
            Mở bằng ứng dụng xác thực trên máy này
          </a>
          <TextField
            key="code"
            name="code"
            label="Mã 6 số trong ứng dụng"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            error={confirm.errors.fields['code']}
          />
        </>
      ) : (
        <>
          <p>
            Đăng nhập sẽ cần thêm mã từ điện thoại, nên lộ mật khẩu chưa đủ để vào trang quản trị.
          </p>
          <TextField
            key="password"
            name="currentPassword"
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            error={start.errors.fields['currentPassword']}
          />
        </>
      )}
      <Button type="submit" disabled={form.saving}>
        {setup ? 'Xác nhận' : 'Bật xác thực hai lớp'}
      </Button>
    </form>
  )
}

function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-3 text-sm">
      <p role="status">Đã bật. Chép các mã dự phòng này ra nơi khác: chúng chỉ hiện một lần.</p>
      <ul aria-label="Mã dự phòng" className="grid max-w-xs grid-cols-2 gap-1 font-mono">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <p>Mỗi mã dùng một lần, khi không có điện thoại.</p>
    </div>
  )
}

function TurnOff({ codesLeft, onDone }: { codesLeft: number; onDone: () => Promise<void> }) {
  const form = useFormSubmit(async (input: { currentPassword: string; code: string }) => {
    await removeTwoFactor(input)
    await onDone()
  })
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    await form.submit({
      currentPassword: String(data.get('currentPassword') ?? ''),
      code: readText(data, 'code').trim(),
    })
  }
  return (
    <form ref={form.formRef} onSubmit={submit} className="max-w-md space-y-3 text-sm" noValidate>
      <p>Đang bật. Còn {codesLeft} mã dự phòng.</p>
      <FormAlert message={form.errors.form} />
      <TextField
        name="currentPassword"
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={form.errors.fields['currentPassword']}
      />
      <TextField
        name="code"
        label="Mã xác thực hoặc mã dự phòng"
        autoComplete="one-time-code"
        error={form.errors.fields['code']}
      />
      <Button type="submit" variant="secondary" disabled={form.saving}>
        Tắt xác thực hai lớp
      </Button>
    </form>
  )
}
