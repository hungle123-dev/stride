import { HeaderSearch } from '@/app/layouts/header-search.tsx'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { productListPath } from '@/features/catalog/index.ts'

/** Đường dẫn sai, sản phẩm hay đơn không tồn tại (kể cả đơn của người khác, FR-ORD-09). */
export function NotFoundPage() {
  return (
    <section className="space-y-6 py-15 text-center lg:py-30">
      <title>Không tìm thấy trang | Stride</title>
      <p aria-hidden="true" className="font-display-caps text-9xl text-neutral-200 lg:text-[10rem]">
        404
      </p>
      <h1 className="font-display-caps text-5xl">Lạc đường rồi</h1>
      <p className="mx-auto max-w-120 text-neutral-600">
        Trang bạn tìm không còn hoặc đường dẫn bị sai. Thử tìm tên sản phẩm, hoặc quay lại trang
        chủ.
      </p>
      <div className="mx-auto max-w-100">
        <HeaderSearch label="Tìm trong cửa hàng" />
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink to="/">Về trang chủ</ButtonLink>
        <ButtonLink to={productListPath({ sort: 'newest' })} variant="secondary">
          Xem hàng mới
        </ButtonLink>
      </div>
    </section>
  )
}
