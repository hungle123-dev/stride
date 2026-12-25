import type { FormEvent, ReactNode, RefObject } from 'react'
import { Button } from '@/components/actions/button.tsx'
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
  children?: ReactNode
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
    <section className="mx-auto max-w-117 space-y-4 py-8 lg:py-20">
      <title>{`${title} | Stride`}</title>
      <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{heading}</h1>
      <p className="text-sm text-neutral-500">{intro}</p>
      <form ref={formRef} noValidate onSubmit={onSubmit} className="space-y-4">
        <FormAlert message={formError} />
        {children}
        <Button type="submit" size="block" disabled={isPending} className="mt-2">
          {isPending ? 'Đang gửi…' : submitLabel}
        </Button>
      </form>
      <p className="text-sm text-neutral-500">{footer}</p>
    </section>
  )
}
