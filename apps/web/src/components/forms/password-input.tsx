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
        className="absolute inset-y-0 right-0 px-4 text-sm"
      >
        {shown ? 'Ẩn' : 'Hiện'}
        <span className="sr-only"> mật khẩu</span>
      </TextButton>
    </div>
  )
}
