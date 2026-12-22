import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Address, AddressFields } from './addresses-api.ts'
import { formErrorsFrom, NO_ERRORS, type FormErrors } from '../../shared/form-errors.ts'
import { TextField } from '../../shared/ui/text-field.tsx'

const FIELDS: { name: keyof AddressFields; label: string; autoComplete: string; empty: string }[] =
  [
    {
      name: 'recipientName',
      label: 'Tên người nhận',
      autoComplete: 'name',
      empty: 'Nhập tên người nhận.',
    },
    { name: 'phone', label: 'Số điện thoại', autoComplete: 'tel', empty: 'Nhập số điện thoại.' },
    {
      name: 'street',
      label: 'Số nhà, tên đường',
      autoComplete: 'address-line1',
      empty: 'Nhập số nhà, tên đường.',
    },
    {
      name: 'ward',
      label: 'Phường, xã',
      autoComplete: 'address-level3',
      empty: 'Nhập phường, xã.',
    },
    {
      name: 'district',
      label: 'Quận, huyện',
      autoComplete: 'address-level2',
      empty: 'Nhập quận, huyện.',
    },
    {
      name: 'province',
      label: 'Tỉnh, thành phố',
      autoComplete: 'address-level1',
      empty: 'Nhập tỉnh, thành phố.',
    },
  ]

// Cùng luật với server (address.schema.ts): di động Việt Nam, bỏ khoảng trắng, chấm, gạch
const PHONE = /^(0|\+84)[35789]\d{8}$/

function readAddress(data: FormData): { input: AddressFields; errors: FormErrors['fields'] } {
  const input = Object.fromEntries(
    FIELDS.map(({ name }) => [name, String(data.get(name) ?? '').trim()]),
  ) as unknown as AddressFields
  const errors: Record<string, string> = {}
  for (const { name, empty } of FIELDS) if (input[name] === '') errors[name] = empty
  if (input.phone !== '' && !PHONE.test(input.phone.replace(/[\s.-]/g, ''))) {
    errors['phone'] = 'Số điện thoại di động không hợp lệ.'
  }
  return { input, errors }
}

interface AddressFormProps {
  initial?: Address
  /** Có ô "Đặt làm mặc định" (chỉ khi thêm mới). */
  allowDefault: boolean
  onSave: (input: AddressFields & { isDefault?: boolean }) => Promise<unknown>
  onCancel: () => void
}

export function AddressForm({ initial, allowDefault, onSave, onCancel }: AddressFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus()
  }, [errors])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const { input, errors: fields } = readAddress(data)
    if (Object.keys(fields).length > 0) return setErrors({ fields })
    setSaving(true)
    try {
      await onSave({ ...input, ...(allowDefault && { isDefault: data.get('isDefault') === 'on' }) })
    } catch (error) {
      setErrors(formErrorsFrom(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="space-y-4 rounded border border-neutral-200 p-4"
    >
      {errors.form && (
        <p role="alert" tabIndex={-1} className="rounded bg-red-50 p-3 text-sm text-red-700">
          {errors.form}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, label, autoComplete }) => (
          <TextField
            key={name}
            name={name}
            label={label}
            autoComplete={autoComplete}
            defaultValue={initial?.[name]}
            error={errors.fields[name]}
          />
        ))}
      </div>
      {allowDefault && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isDefault" /> Đặt làm địa chỉ mặc định
        </label>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving ? 'Đang lưu…' : 'Lưu địa chỉ'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-neutral-300 px-4 py-2 text-sm"
        >
          Huỷ
        </button>
      </div>
    </form>
  )
}
