import { ButtonLink } from '@/components/actions/button-link.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { productListPath } from '@/features/catalog/index.ts'

/** Đường dẫn sai, sản phẩm hay đơn không tồn tại (kể cả đơn của người khác, FR-ORD-09). */
export function NotFoundPage() {
  return (
    <section className="py-15">
      <title>Không tìm thấy trang | Stride</title>
      <h1 className="sr-only">Không tìm thấy trang</h1>
      <EmptyState title="Không tìm thấy trang">
        <ButtonLink to={productListPath()}>Xem sản phẩm</ButtonLink>
      </EmptyState>
    </section>
  )
}
