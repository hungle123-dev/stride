/** Lỗi chung của cả form, ở đầu form; `tabIndex` để `useFocusFirstError` đưa focus tới. */
export function FormAlert({ message }: { message: string | undefined }) {
  if (message === undefined) return null
  return (
    <p role="alert" tabIndex={-1} className="rounded-xl border-[1.5px] border-danger p-4 text-sm">
      {message}
    </p>
  )
}
