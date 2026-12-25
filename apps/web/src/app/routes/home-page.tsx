import { ButtonLink } from '@/components/actions/button-link.tsx'
import { productListPath, ProductRail, ShopBySport } from '@/features/catalog/index.ts'
import { HomeHero } from './home-hero.tsx'

// Mỗi băng chuyền 12 sản phẩm: đủ vài lần bấm "xem tiếp", vẫn nhẹ cho trang chủ
const RAIL_LIMIT = 12

const RAILS = {
  new: { id: 'new-title', title: 'Hàng mới về', params: { sort: 'newest' } },
  featured: { id: 'featured-title', title: 'Được yêu thích', params: { sort: 'featured' } },
} as const

/** Trang chủ (WEB-04), bố cục theo mock Studio: banner, hàng mới, câu chuyện, môn thể thao, nổi bật. */
export function HomePage() {
  return (
    <div className="space-y-11">
      <title>Stride: đồ thể thao</title>
      <HomeHero />
      <Rail kind="new" />
      <Editorial />
      <ShopBySport />
      <Rail kind="featured" />
    </div>
  )
}

function Editorial() {
  return (
    <section
      aria-labelledby="editorial-title"
      className="grid bg-ink text-white md:grid-cols-[1.5fr_1fr]"
    >
      <img
        src="/campaign/running.webp"
        alt=""
        loading="lazy"
        className="h-full max-h-150 min-h-80 w-full object-cover"
      />
      <div className="flex flex-col items-start justify-center gap-6 p-8 lg:p-[5vw]">
        <p className="text-xs font-semibold tracking-widest uppercase">Pace Runner 2</p>
        <h2 id="editorial-title" className="font-display-caps text-5xl lg:text-7xl">
          Êm từ bước đầu.
        </h2>
        <ButtonLink
          to={productListPath({ q: 'Pace Runner' })}
          variant="secondary"
          className="text-ink"
        >
          Xem sản phẩm
        </ButtonLink>
      </div>
    </section>
  )
}

function Rail({ kind }: { kind: keyof typeof RAILS }) {
  const { id, title, params } = RAILS[kind]
  const query = new URLSearchParams({ ...params, limit: String(RAIL_LIMIT) }).toString()
  return <ProductRail id={id} title={title} query={query} moreHref={productListPath(params)} />
}
