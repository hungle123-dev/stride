import { Button } from '@/components/actions/button.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'

/** Lỗi lúc vẽ trang hoặc không tải được mã của trang (thường ngay sau một lần deploy). */
export function UnexpectedErrorPage() {
  return (
    <main className="px-4 py-15">
      <title>Có lỗi xảy ra | Stride</title>
      <h1 className="sr-only">Có lỗi xảy ra</h1>
      <EmptyState title="Trang gặp lỗi">
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
      </EmptyState>
    </main>
  )
}
