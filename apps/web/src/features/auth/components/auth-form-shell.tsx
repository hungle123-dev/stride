import { useId, type FormEvent, type ReactNode, type RefObject } from 'react'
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
  footer?: ReactNode
  /** Một phần của trang khác: tiêu đề cấp 2, không đổi tên trang */
  asSection?: boolean | undefined
  children?: ReactNode
}

/** Khung chung của form đăng nhập, đăng ký. `noValidate` để mọi lỗi hiện cùng một kiểu. */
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
  asSection,
  children,
}: AuthFormShellProps) {
  const headingId = useId()
  const Heading = asSection ? 'h2' : 'h1'
  return (
    <section
      className={`mx-auto max-w-117 space-y-4 ${asSection ? 'border-t border-neutral-200 pt-8 pb-8 lg:-mt-12 lg:pb-20' : 'py-8 lg:py-20'}`}
    >
      {!asSection && <title>{`${title} | Stride`}</title>}
      <Heading
        id={headingId}
        className={
          asSection
            ? 'text-2xl font-semibold tracking-tight'
            : 'text-3xl font-semibold tracking-tight lg:text-4xl'
        }
      >
        {heading}
      </Heading>
      <p className="text-sm text-neutral-500">{intro}</p>
      <form
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        aria-labelledby={headingId}
        className="space-y-4"
      >
        <FormAlert message={formError} />
        {children}
        <Button type="submit" size="block" disabled={isPending} className="mt-2">
          {isPending ? 'Đang gửi…' : submitLabel}
        </Button>
      </form>
      {footer !== undefined && <p className="text-sm text-neutral-500">{footer}</p>}
    </section>
  )
}
