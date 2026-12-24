import type { FormEvent, ReactNode, RefObject } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { FormAlert } from '@/components/ui/form-alert.tsx'

interface AuthFormShellProps {
  title: string
  formRef: RefObject<HTMLFormElement | null>
  formError: string | undefined
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  submitLabel: string
  isPending: boolean
  footer: ReactNode
  children: ReactNode
}

/** Khung chung của trang đăng nhập, đăng ký. `noValidate` để mọi lỗi hiện cùng một kiểu. */
export function AuthFormShell(props: AuthFormShellProps) {
  return (
    <section className="mx-auto max-w-sm space-y-6 py-8">
      <title>{`${props.title} | Stride`}</title>
      <h1 className="text-2xl font-bold">{props.title}</h1>
      <form ref={props.formRef} noValidate onSubmit={props.onSubmit} className="space-y-4">
        <FormAlert message={props.formError} />
        {props.children}
        <Button type="submit" size="block" disabled={props.isPending}>
          {props.isPending ? 'Đang gửi…' : props.submitLabel}
        </Button>
      </form>
      <p className="text-sm">{props.footer}</p>
    </section>
  )
}
