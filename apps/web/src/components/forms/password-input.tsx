import { useState } from 'react'
import { TextButton } from '@/components/actions/text-button.tsx'
import { TextInput, type TextInputProps } from '@/components/forms/text-input.tsx'

/** Ô mật khẩu có nút hiện chữ. */
export function PasswordInput(input: Omit<TextInputProps, 'type' | 'look' | 'className'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <TextInput {...input} type={shown ? 'text' : 'password'} className="pr-16" />
      <TextButton
        tone="muted"
        onClick={() => setShown(!shown)}
        aria-pressed={shown}
        className="password-toggle absolute inset-y-1 right-1 rounded-md px-3 text-sm"
      >
        {shown ? 'Ẩn' : 'Hiện'}
        <span className="sr-only"> mật khẩu</span>
      </TextButton>
    </div>
  )
}
