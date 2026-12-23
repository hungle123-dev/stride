import { Link } from 'react-router'
import type { ProductCard as ProductCardData } from './products-api.ts'
import { ProductCard } from './product-card.tsx'
import { useProducts } from './use-products.ts'
import { useRailScroll } from './use-rail-scroll.ts'

const TRACK = 'flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2'
const ITEM = 'w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[23%]'
const ARROW =
  'grid size-10 place-items-center rounded-full bg-neutral-100 hover:bg-neutral-200 disabled:opacity-40 motion-safe:transition-colors'

// Khung giữ chỗ cùng kích thước với thẻ thật (ảnh vuông, tên, hai dòng phụ, giá), để thẻ tải xong
// không đẩy phần dưới đi chỗ khác (NFR-07)
function RailSkeleton() {
  return (
    <ul aria-hidden="true" className={TRACK}>
      {[1, 2, 3, 4].map((key) => (
        <li key={key} className={`${ITEM} flex flex-col gap-2`}>
          <div className="aspect-square bg-neutral-100" />
          <div className="h-6 w-3/4 bg-neutral-100" />
          <div className="h-5 w-1/2 bg-neutral-100" />
          <div className="h-5 w-1/3 bg-neutral-100" />
          <div className="h-6 w-1/4 bg-neutral-100" />
        </li>
      ))}
    </ul>
  )
}

function RailTrack({ title, cards }: { title: string; cards: ProductCardData[] }) {
  const rail = useRailScroll()
  return (
    <div className="space-y-3">
      <div className="hidden justify-end gap-2 md:flex">
        <button
          type="button"
          aria-label={`${title}: xem trước`}
          className={ARROW}
          disabled={rail.atStart}
          onClick={() => rail.scroll(-1)}
        >
          <span aria-hidden="true">←</span>
        </button>
        <button
          type="button"
          aria-label={`${title}: xem tiếp`}
          className={ARROW}
          disabled={rail.atEnd}
          onClick={() => rail.scroll(1)}
        >
          <span aria-hidden="true">→</span>
        </button>
      </div>
      {/* tabIndex: vùng cuộn nhận focus thì cuộn được bằng phím mũi tên */}
      <ul ref={rail.ref} tabIndex={0} aria-label={title} className={TRACK} onScroll={rail.update}>
        {cards.map((card) => (
          <li key={card.styleCode} className={ITEM}>
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Băng chuyền sản phẩm cuộn ngang (WEB-20). Lỗi hoặc không có sản phẩm thì ẩn, trang vẫn hiện phần khác. */
export function ProductRail(props: { id: string; title: string; query: string; moreHref: string }) {
  const { id, title, query, moreHref } = props
  const products = useProducts(query)
  if (products.isError || products.data?.data.length === 0) return null
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-2xl font-bold">
          {title}
        </h2>
        {/* Ba băng chuyền cùng có "Xem tất cả": tên đầy đủ để trình đọc màn hình phân biệt */}
        <Link
          to={moreHref}
          aria-label={`Xem tất cả ${title.toLowerCase()}`}
          className="text-sm font-medium underline"
        >
          Xem tất cả
        </Link>
      </div>
      {products.data ? <RailTrack title={title} cards={products.data.data} /> : <RailSkeleton />}
    </section>
  )
}
