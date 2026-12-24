import type { FormEvent, ReactNode, RefObject } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Logo } from '@/components/display/logo.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'

interface AuthFormShellProps {
  title: string
  /** Câu lớn đầu trang; `title` là tên trang trên thẻ trình duyệt. */
  heading: string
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
export function AuthFormShell({
  title,
  heading,
  intro,
  formRef,
  formError,
  onSubmit,
  submitLabel,
  isPending,
  footer,
  children,
}: AuthFormShellProps) {
  return (
    <section className="mx-auto max-w-115 space-y-6 py-6 lg:py-15">
      <title>{`${title} | Stride`}</title>
      <div aria-hidden="true">
        <Logo className="h-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-3xl font-medium">{heading}</h1>
        <p className="text-neutral-500">{intro}</p>
      </div>
      <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-6">
        <FormAlert message={formError} />
        {children}
        <div className="flex flex-wrap-reverse items-center justify-between gap-4 pt-3">
          <p className="text-sm text-neutral-500">{footer}</p>
          <Button type="submit" disabled={isPending} className="px-9">
            {isPending ? 'Đang gửi…' : submitLabel}
          </Button>
        </div>
      </form>
    </section>
  )
}
