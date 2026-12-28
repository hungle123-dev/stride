import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { useProducts } from '@/features/catalog/api/use-products.ts'
import { useRailScroll } from '@/features/catalog/hooks/use-rail-scroll.ts'
import type { ProductCardData } from '@/types/api.ts'
import { ProductCard } from './product-card.tsx'

// Thanh cuộn ẩn: đã có nút mũi tên trên màn rộng, còn màn hẹp thì vuốt
// Màn hẹp: dải ảnh chạy sát mép màn hình, thẻ sau ló ra để khách biết còn vuốt được
const TRACK =
  '-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-2 overflow-x-auto px-6 lg:mx-0 lg:scroll-px-0 lg:gap-3 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
const ITEM = 'w-[72%] shrink-0 snap-start sm:w-[44%] md:w-[31%] lg:w-[calc((100%-2.25rem)/4)]'

interface RailProps {
  id: string
  title: string
  query: string
  moreHref: string
  /** Bỏ sản phẩm này khỏi dải: đang xem nó rồi (trang chi tiết). */
  excludeSlug?: string
}

/** Băng chuyền sản phẩm cuộn ngang (WEB-20). Lỗi hoặc không có sản phẩm thì ẩn, trang vẫn hiện phần khác. */
export function ProductRail({ id, title, query, moreHref, excludeSlug }: RailProps) {
  const products = useProducts(query)
  const seen = new Set<string>()
  const cards = products.data?.data.filter(({ productSlug }) => {
    if (productSlug === excludeSlug || seen.has(productSlug)) return false
    seen.add(productSlug)
    return true
  })
  if (products.isLoadingError || cards?.length === 0) return null
  const header = { id, title, moreHref }
  return (
    <section aria-labelledby={id}>
      {cards ? (
        <RailTrack header={header} cards={cards} />
      ) : (
        <>
          <RailHeader {...header} />
          <RailSkeleton />
        </>
      )}
    </section>
  )
}

type HeaderProps = Omit<RailProps, 'query' | 'excludeSlug'>

/** Tiêu đề bên trái; "Xem tất cả" và nút mũi tên (khi đã có thẻ) bên phải, như các cửa hàng lớn. */
function RailHeader({ id, title, moreHref, children }: HeaderProps & { children?: ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <h2 id={id} className="text-2xl font-semibold">
        {title}
      </h2>
      <div className="flex items-center gap-3">
        {/* Ba băng chuyền cùng có "Xem tất cả": tên đầy đủ để trình đọc màn hình phân biệt */}
        <Link
          to={moreHref}
          aria-label={`Xem tất cả ${title.toLowerCase()}`}
          className="font-medium whitespace-nowrap text-neutral-500 hover:text-ink"
        >
          Xem tất cả
        </Link>
        {children}
      </div>
    </div>
  )
}

function RailTrack({ header, cards }: { header: HeaderProps; cards: ProductCardData[] }) {
  const rail = useRailScroll()
  return (
    <>
      <RailHeader {...header}>
        <div className="hidden gap-3 md:flex">
          <IconButton
            label={`${header.title}: xem trước`}
            tone="soft"
            size="lg"
            disabled={rail.atStart}
            onClick={() => rail.scroll(-1)}
          >
            <Icon name="chevron-left" />
          </IconButton>
          <IconButton
            label={`${header.title}: xem tiếp`}
            tone="soft"
            size="lg"
            disabled={rail.atEnd}
            onClick={() => rail.scroll(1)}
          >
            <Icon name="chevron-right" />
          </IconButton>
        </div>
      </RailHeader>
      {/* tabIndex: vùng cuộn nhận focus thì cuộn được bằng phím mũi tên */}
      <ul
        ref={rail.ref}
        tabIndex={0}
        aria-label={header.title}
        className={TRACK}
        onScroll={rail.update}
      >
        {cards.map((card) => (
          <li key={card.styleCode} className={ITEM}>
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
    </>
  )
}

// Khung giữ chỗ cùng kích thước với thẻ thật (ảnh vuông, nhãn, tên, hai dòng phụ, giá), để thẻ tải
// xong không đẩy phần dưới đi chỗ khác (NFR-07)
function RailSkeleton() {
  return (
    <ul aria-hidden="true" className={TRACK}>
      {[1, 2, 3, 4].map((key) => (
        <li key={key} className={`${ITEM} space-y-2`}>
          <div className="aspect-square bg-neutral-100" />
          <div className="h-5 w-3/4 bg-neutral-100" />
          <div className="h-5 w-1/2 bg-neutral-100" />
          <div className="h-5 w-1/3 bg-neutral-100" />
          <div className="h-6 w-1/4 bg-neutral-100" />
        </li>
      ))}
    </ul>
  )
}
