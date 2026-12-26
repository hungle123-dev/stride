import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/actions/button.tsx'
import { ApiError } from '@/lib/api-client.ts'

/** Thông báo lỗi kèm mã lỗi và mã tra cứu, để khách báo lại được cho cửa hàng. */
export function ErrorMessage({ what, error }: { what: string; error: Error }) {
  const queryClient = useQueryClient()
  // Chỉ tải lại những truy vấn đang hỏng trên màn hình, không đụng dữ liệu đã có
  const retry = () =>
    void queryClient.refetchQueries({
      type: 'active',
      predicate: (query) => query.state.status === 'error',
    })
  return (
    <p role="alert" className="rounded-xl border-[1.5px] border-danger p-4 text-sm">
      Không tải được {what}: {error.message}
      {error instanceof ApiError && (
        <>
          {' '}
          (<code>{error.code}</code>
          {error.requestId && <>, mã tra cứu {error.requestId}</>})
        </>
      )}{' '}
      <Button variant="link" onClick={retry}>
        Thử lại
      </Button>
    </p>
  )
}
