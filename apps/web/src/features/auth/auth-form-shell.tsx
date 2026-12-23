import type { FormEvent, ReactNode, RefObject } from 'react'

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
      <h1 className="text-2xl font-bold">{props.title}</h1>
      <form ref={props.formRef} noValidate onSubmit={props.onSubmit} className="space-y-4">
        {props.formError && (
          <p role="alert" tabIndex={-1} className="rounded bg-red-50 p-3 text-sm text-red-700">
            {props.formError}
          </p>
        )}
        {props.children}
        <button
          type="submit"
          disabled={props.isPending}
          className="w-full rounded bg-black px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {props.isPending ? 'Đang gửi…' : props.submitLabel}
        </button>
      </form>
      <p className="text-sm">{props.footer}</p>
    </section>
  )
}
