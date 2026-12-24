import { ButtonLink } from '@/components/actions/button-link.tsx'
import {
  productListPath,
  ProductRail,
  ShopByCategory,
  ShopByGender,
  ShopBySport,
} from '@/features/catalog/index.ts'

// Mỗi băng chuyền 12 sản phẩm: đủ vài lần bấm "xem tiếp", vẫn nhẹ cho trang chủ
const RAIL_LIMIT = 12

const RAILS = {
  new: { id: 'new-title', title: 'Hàng mới về', params: { sort: 'newest' } },
  sale: { id: 'sale-rail-title', title: 'Đang giảm giá', params: { onSale: 'true' } },
} as const

const COLLECTIONS = [
  {
    kicker: 'Chạy bộ',
    title: 'Bám đường, chạy đều nhịp',
    action: 'Mua đồ chạy bộ',
    sport: 'chay-bo',
    image: '/campaign/running.webp',
  },
  {
    kicker: 'Bóng đá',
    title: 'Sân cỏ tự nhiên hay cỏ nhân tạo',
    action: 'Mua đồ bóng đá',
    sport: 'bong-da',
    image: '/campaign/football.webp',
  },
]

// Chỉ những điều luật nghiệp vụ bảo đảm; mức miễn phí giao hàng nằm trong cấu hình API (BR-07)
const PROMISES = [
  { title: 'Thanh toán khi nhận hàng', text: 'Trả tiền mặt cho người giao khi nhận hàng.' },
  { title: 'Trả online qua VNPay', text: 'Đơn được ghi đã trả khi VNPay báo đã nhận tiền.' },
  {
    title: 'Huỷ đơn miễn phí',
    text: 'Đơn còn chờ xác nhận thì tự huỷ được trong mục Đơn hàng.',
  },
]

/** Trang chủ (WEB-04, UI-03): banner, hai băng chuyền sản phẩm, bộ sưu tập, ô dẫn vào nhóm hàng, cam kết. */
export function HomePage() {
  return (
    <div className="space-y-15 lg:space-y-21">
      <title>Stride: đồ thể thao</title>
      <Hero />
      <Rail kind="new" />
      <Collections />
      <ShopBySport />
      <Rail kind="sale" />
      <ShopByGender />
      <Promises />
      <ShopByCategory />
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
      className="relative isolate -mx-6 -mt-6 flex h-[clamp(30rem,68vh,51rem)] flex-col items-start justify-end gap-6 px-6 pb-12 text-white lg:-mx-12 lg:px-12"
    >
      <img
        src="/campaign/trail-1280.webp"
        srcSet="/campaign/trail-768.webp 768w, /campaign/trail-1280.webp 1280w"
        sizes="100vw"
        fetchPriority="high"
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/80 to-ink/10" />
      <p className="text-xs font-medium tracking-widest uppercase">Chạy bộ địa hình</p>
      <h1 id="hero-title" className="font-display-caps max-w-2xl text-7xl md:text-9xl">
        Ra khỏi lối quen
      </h1>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <ButtonLink
          to={productListPath({ sort: 'newest' })}
          variant="secondary"
          className="text-ink"
        >
          Xem hàng mới
        </ButtonLink>
        <a href="#gender-title" className="font-medium underline underline-offset-4">
          Mua cho ai?
        </a>
      </div>
    </section>
  )
}

function Rail({ kind }: { kind: keyof typeof RAILS }) {
  const { id, title, params } = RAILS[kind]
  const query = new URLSearchParams({ ...params, limit: String(RAIL_LIMIT) }).toString()
  return <ProductRail id={id} title={title} query={query} moreHref={productListPath(params)} />
}

/** Hai ô bộ sưu tập lớn. */
function Collections() {
  return (
    <section aria-labelledby="collection-title">
      <h2 id="collection-title" className="mb-6 text-2xl font-medium">
        Nổi bật
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {COLLECTIONS.map(({ kicker, title, action, sport, image }) => (
          <li
            key={sport}
            className="relative isolate flex min-h-96 flex-col items-start justify-end gap-3 p-6 text-white lg:aspect-4/5 lg:p-12"
          >
            <img
              src={image}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-20 size-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-ink/80 to-transparent" />
            <p className="font-medium">{kicker}</p>
            <h3 className="font-display-caps max-w-sm text-5xl">{title}</h3>
            <ButtonLink
              to={productListPath({ sport })}
              variant="secondary"
              size="sm"
              className="text-ink"
            >
              {action}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Promises() {
  return (
    <section
      aria-labelledby="promise-title"
      className="grid gap-9 bg-ink px-6 py-15 text-white md:grid-cols-4 lg:px-12"
    >
      <h2 id="promise-title" className="font-display-caps text-5xl">
        Mua yên tâm
      </h2>
      {PROMISES.map(({ title, text }) => (
        <div key={title} className="space-y-2">
          <p className="font-medium">{title}</p>
          <p className="text-sm text-neutral-300">{text}</p>
        </div>
      ))}
    </section>
  )
}
