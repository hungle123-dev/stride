import { ApiError } from '@/lib/api-client.ts'

/** Thông báo lỗi kèm mã lỗi và mã tra cứu, để khách báo lại được cho cửa hàng. */
export function ErrorMessage({ what, error }: { what: string; error: Error }) {
  return (
    <p role="alert" className="rounded-xl border-[1.5px] border-danger p-4 text-sm">
      Không tải được {what}: {error.message}
      {error instanceof ApiError && (
        <>
          {' '}
          (<code>{error.code}</code>
          {error.requestId && <>, mã tra cứu {error.requestId}</>})
        </>
      )}
    </p>
  )
}
