import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { Checkbox } from '@/components/forms/checkbox.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import type { Address, AddressFields } from '@/features/account/api/addresses-api.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import type { FormErrors } from '@/utils/form-errors.ts'
import { RegionFields } from './region-fields.tsx'

const FIELDS: {
  name: 'recipientName' | 'phone' | 'street'
  label: string
  type?: 'tel'
  autoComplete: string
  empty: string
}[] = [
  {
    name: 'recipientName',
    label: 'Tên người nhận',
    autoComplete: 'name',
    empty: 'Nhập tên người nhận.',
  },
  {
    name: 'phone',
    type: 'tel',
    label: 'Số điện thoại',
    autoComplete: 'tel',
    empty: 'Nhập số điện thoại.',
  },
  {
    name: 'street',
    label: 'Số nhà, tên đường',
    autoComplete: 'address-line1',
    empty: 'Nhập số nhà, tên đường.',
  },
]

const REGIONS = [
  { name: 'province', empty: 'Chọn tỉnh, thành phố.' },
  { name: 'ward', empty: 'Chọn phường, xã.' },
] as const

// Cùng luật với server (address.schema.ts): di động Việt Nam, bỏ khoảng trắng, chấm, gạch
const PHONE = /^(0|\+84)[35789]\d{8}$/

interface AddressFormProps {
  initial?: Address
  /** Có ô "Đặt làm mặc định" (chỉ khi thêm mới). */
  allowDefault: boolean
  onSave: (input: AddressFields & { isDefault?: boolean }) => Promise<unknown>
  onCancel: () => void
}

export function AddressForm({ initial, allowDefault, onSave, onCancel }: AddressFormProps) {
  const { formRef, errors, setErrors, saving, submit } = useFormSubmit(onSave)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const { input, errors: fields } = readAddress(data)
    if (Object.keys(fields).length > 0) return setErrors({ fields })
    void submit({ ...input, ...(allowDefault && { isDefault: data.get('isDefault') === 'on' }) })
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      className="space-y-6 rounded-xl border border-neutral-200 p-6"
    >
      <FormAlert message={errors.form} />
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, label, autoComplete, type }, index) => (
          <TextField
            key={name}
            name={name}
            type={type}
            // Form vừa mở: đưa focus vào ô đầu
            autoFocus={index === 0}
            label={label}
            autoComplete={autoComplete}
            defaultValue={initial?.[name]}
            error={errors.fields[name]}
          />
        ))}
        <RegionFields initial={initial} errors={errors.fields} />
      </div>
      {allowDefault && (
        <Checkbox name="isDefault" look="small">
          Đặt làm địa chỉ mặc định
        </Checkbox>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? 'Đang lưu…' : 'Lưu địa chỉ'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Huỷ
        </Button>
      </div>
    </form>
  )
}

function readAddress(data: FormData): { input: AddressFields; errors: FormErrors['fields'] } {
  const required = [...FIELDS, ...REGIONS]
  const input = Object.fromEntries(
    required.map(({ name }) => [name, readText(data, name)]),
  ) as unknown as AddressFields
  const errors: Record<string, string> = {}
  for (const { name, empty } of required) if (input[name] === '') errors[name] = empty
  if (input.phone !== '' && !PHONE.test(input.phone.replace(/[\s.-]/g, ''))) {
    errors['phone'] = 'Số điện thoại di động không hợp lệ.'
  }
  return { input, errors }
}
