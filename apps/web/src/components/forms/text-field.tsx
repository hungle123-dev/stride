import { Field } from '@/components/forms/field.tsx'
import { PasswordInput } from '@/components/forms/password-input.tsx'
import { TextInput, type TextInputProps } from '@/components/forms/text-input.tsx'

interface TextFieldProps extends Omit<TextInputProps, 'look' | 'className'> {
  name: string
  label: string
  hideLabel?: boolean
  hint?: string
  error?: string | undefined
}

/** Ô nhập có nhãn; `type="password"` kèm nút hiện chữ. */
export function TextField({ label, hideLabel, hint, error, type, ...input }: TextFieldProps) {
  return (
    <Field label={label} hideLabel={hideLabel} hint={hint} error={error}>
      {(control) =>
        type === 'password' ? (
          <PasswordInput {...control} {...input} />
        ) : (
          <TextInput {...control} type={type} {...input} />
        )
      }
    </Field>
  )
}
