import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api-client.ts'
import { Button } from './button.tsx'

/**
 * Không tải được dữ liệu: nói bằng lời khách hiểu và cho thử lại tại chỗ. Lỗi từ API kèm mã lỗi, mã
 * tra cứu để khách báo lại được cho cửa hàng.
 */
export function ErrorMessage({ what, error }: { what: string; error: Error }) {
  const queryClient = useQueryClient()
  // Thử lại mọi phần đang hỏng của trang: mất mạng thì chúng hỏng cùng lúc
  const retry = () =>
    queryClient.refetchQueries({
      type: 'active',
      predicate: (query) => query.state.status === 'error',
    })
  return (
    <div className="space-y-4 rounded-xl bg-neutral-100 px-6 py-9 text-center">
      <div role="alert">
        <p className="font-medium">Không tải được {what}.</p>
        <p className="text-sm text-neutral-600">
          {error instanceof ApiError ? (
            <>
              {error.message} (<code>{error.code}</code>
              {error.requestId && <>, mã tra cứu {error.requestId}</>})
            </>
          ) : (
            'Kiểm tra kết nối mạng rồi thử lại.'
          )}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => void retry()}>
        Thử lại
      </Button>
    </div>
  )
}
