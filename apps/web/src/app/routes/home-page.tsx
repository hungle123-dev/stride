import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { productListPath, ProductRail, ShopBySport } from '@/features/catalog/index.ts'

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
      <Hero />
      <Rail kind="new" />
      <Editorial />
      <ShopBySport />
      <Rail kind="featured" />
    </div>
  )
}

/**
 * Banner chính, kín bề ngang, ảnh tự host. Ảnh là phần tử LCP nên tải ưu tiên; màn hẹp lấy bản nhỏ.
 * Không tự chuyển ảnh (NFR-11).
 */
function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate -mx-6 -mt-6 flex h-[clamp(30rem,68vh,51rem)] flex-col items-start justify-end gap-6 px-6 pb-12 text-white lg:-mx-12 lg:px-[4vw]"
    >
      <img
        src="/campaign/trail-1280.webp"
        srcSet="/campaign/trail-768.webp 768w, /campaign/trail-1280.webp 1280w"
        sizes="100vw"
        fetchPriority="high"
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/70 to-transparent" />
      <p className="flex items-center gap-2.5 text-xs font-semibold tracking-widest uppercase">
        <span aria-hidden="true" className="h-0.75 w-6.5 bg-brand" />
        Stride / Chạy bộ địa hình
      </p>
      <h1 id="hero-title" className="font-display-caps max-w-2xl text-7xl md:text-9xl">
        Ra khỏi lối quen.
      </h1>
      <ButtonLink
        to={productListPath({ sport: 'chay-bo' })}
        variant="secondary"
        className="text-ink"
      >
        Khám phá đồ chạy bộ <Icon name="arrow-right" className="ml-4 size-5" />
      </ButtonLink>
    </section>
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
