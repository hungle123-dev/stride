import { Link } from 'react-router'
import { buttonClass } from '../../shared/ui/button-class.ts'
import { productListPath } from './catalog-links.ts'
import { ProductRail } from './product-rail.tsx'
import { ShopByCategory } from './shop-by-category.tsx'
import { ShopByGender } from './shop-by-gender.tsx'
import { ShopBySport } from './shop-by-sport.tsx'

// Nút trên nền tối: đảo màu so với nút thường (10-quy-uoc-code mục 3.6)
const ON_DARK =
  'inline-flex h-11.5 items-center rounded-full px-6 font-medium motion-safe:transition-colors'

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
          Mua theo giới tính
        </a>
      </div>
    </section>
  )
}

// Mỗi băng chuyền 12 sản phẩm: đủ vài lần bấm "xem tiếp", vẫn nhẹ cho trang chủ
const RAIL_LIMIT = 12

const RAILS = {
  new: { id: 'new-title', title: 'Hàng mới', params: { sort: 'newest' } },
  featured: { id: 'featured-title', title: 'Nổi bật', params: {} },
  sale: { id: 'sale-rail-title', title: 'Đang giảm giá', params: { onSale: 'true' } },
} as const

function Rail({ kind }: { kind: keyof typeof RAILS }) {
  const { id, title, params } = RAILS[kind]
  const query = new URLSearchParams({ ...params, limit: String(RAIL_LIMIT) }).toString()
  return <ProductRail id={id} title={title} query={query} moreHref={productListPath(params)} />
}

function SaleBanner() {
  return (
    <section
      aria-labelledby="sale-title"
      className="flex flex-col items-start gap-6 bg-neutral-100 px-6 py-12 md:flex-row md:items-end md:justify-between lg:px-12"
    >
      <div className="space-y-3">
        <h2 id="sale-title" className="font-display-caps text-5xl">
          Hàng giảm giá
        </h2>
        <p className="text-neutral-600">Giá sale đã gồm mức giảm; % giảm ghi trên từng sản phẩm.</p>
      </div>
      <Link to={productListPath({ onSale: 'true' })} className={buttonClass({})}>
        Xem hàng sale
      </Link>
    </section>
  )
}

// Chỉ những điều luật nghiệp vụ bảo đảm; mức miễn phí giao hàng nằm trong cấu hình API (BR-07)
const PROMISES = [
  { title: 'Thanh toán khi nhận hàng', text: 'Trả tiền mặt cho người giao khi nhận hàng.' },
  { title: 'Trả online qua VNPay', text: 'Đơn được ghi đã trả khi VNPay báo đã nhận tiền.' },
  {
    title: 'Huỷ đơn miễn phí',
    text: 'Đơn còn chờ xác nhận thì tự huỷ được trong mục Đơn của tôi.',
  },
]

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

/** Trang chủ (WEB-04, UI-03): banner, ba băng chuyền sản phẩm, ô dẫn vào nhóm hàng, cam kết. */
export function HomePage() {
  return (
    <div className="space-y-15 lg:space-y-21">
      <title>Stride: đồ thể thao</title>
      <Hero />
      <Rail kind="new" />
      <Rail kind="featured" />
      <ShopBySport />
      <SaleBanner />
      <Rail kind="sale" />
      <ShopByGender />
      <Promises />
      <ShopByCategory />
    </div>
  )
}
