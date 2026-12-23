/** Lỗi chung của cả form, ở đầu form; `tabIndex` để `useFocusFirstError` đưa focus tới. */
export function FormAlert({ message }: { message: string | undefined }) {
  if (message === undefined) return null
  return (
    <p role="alert" tabIndex={-1} className="rounded bg-red-50 p-3 text-sm text-red-700">
      {message}
    </p>
  )
}
