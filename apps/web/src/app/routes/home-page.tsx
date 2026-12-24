import { Link } from 'react-router'
import {
  productListPath,
  ProductRail,
  ShopByCategory,
  ShopByGender,
  ShopBySport,
} from '@/features/catalog/index.ts'

// Nút trên nền tối: đảo màu so với nút thường (10-quy-uoc-code mục 3.6)
const ON_DARK =
  'inline-flex h-11.5 items-center rounded-full px-6 font-medium motion-safe:transition-colors'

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
    tone: 'bg-neutral-700',
  },
  {
    kicker: 'Bóng đá',
    title: 'Sân cỏ tự nhiên hay cỏ nhân tạo',
    action: 'Mua đồ bóng đá',
    sport: 'bong-da',
    tone: 'bg-neutral-600',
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
 * Banner chính, kín bề ngang. Chưa có ảnh nên dùng nền tối; khi có ảnh (tự host, có giấy phép) thì
 * đặt `<img fetchpriority="high">` phủ cả khối và giữ chữ ở trên. Khối chữ là phần tử LCP nên không
 * ẩn lúc đầu.
 */
function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="-mx-6 -mt-6 flex min-h-[28rem] flex-col items-center justify-end gap-4 bg-neutral-800 px-6 pt-24 pb-15 text-center text-white lg:-mx-12 lg:min-h-[36rem] lg:pb-21"
    >
      <p className="font-medium">Hàng mới mỗi tuần</p>
      <h1 id="hero-title" className="font-display-caps text-6xl md:text-8xl">
        Chạy xa hơn mỗi ngày
      </h1>
      <p className="max-w-xl text-neutral-300">
        Giày, quần áo và phụ kiện thể thao cho chạy bộ, tập luyện và sân bóng.
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Link
          to={productListPath({ sort: 'newest' })}
          className={`${ON_DARK} bg-white text-ink hover:bg-neutral-300`}
        >
          Xem hàng mới
        </Link>
        <a
          href="#gender-title"
          className={`${ON_DARK} border-[1.5px] border-neutral-400 hover:border-white`}
        >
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

/** Hai ô bộ sưu tập lớn. Chưa có ảnh nên dùng nền tối, như banner. */
function Collections() {
  return (
    <section aria-labelledby="collection-title">
      <h2 id="collection-title" className="mb-6 text-2xl font-medium">
        Nổi bật
      </h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {COLLECTIONS.map(({ kicker, title, action, sport, tone }) => (
          <li
            key={sport}
            className={`flex min-h-96 flex-col items-start justify-end gap-3 p-6 text-white lg:aspect-4/5 lg:p-12 ${tone}`}
          >
            <p className="font-medium">{kicker}</p>
            <h3 className="font-display-caps max-w-sm text-5xl">{title}</h3>
            <Link
              to={productListPath({ sport })}
              className="mt-3 inline-flex h-10 items-center rounded-full bg-white px-6 font-medium text-ink hover:bg-neutral-300 motion-safe:transition-colors"
            >
              {action}
            </Link>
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
