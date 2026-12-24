import type { FormEvent, ReactNode, RefObject } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { FormAlert } from '@/components/ui/form-alert.tsx'

interface AuthFormShellProps {
  title: string
  /** Một câu dưới tiêu đề: đăng nhập, đăng ký để được gì. */
  intro: string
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
    <section className="mx-auto max-w-115 space-y-6 py-6 lg:py-15">
      <title>{`${props.title} | Stride`}</title>
      <p aria-hidden="true" className="font-display-caps text-4xl">
        Stride
      </p>
      <div className="space-y-2">
        <h1 className="text-3xl font-medium">{props.title}</h1>
        <p className="text-neutral-500">{props.intro}</p>
      </div>
      <form ref={props.formRef} noValidate onSubmit={props.onSubmit} className="space-y-6">
        <FormAlert message={props.formError} />
        {props.children}
        <div className="flex flex-wrap-reverse items-center justify-between gap-4 pt-3">
          <p className="text-sm text-neutral-500">{props.footer}</p>
          <Button type="submit" disabled={props.isPending} className="px-9">
            {props.isPending ? 'Đang gửi…' : props.submitLabel}
          </Button>
        </div>
      </form>
    </section>
  )
}
