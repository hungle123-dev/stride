import { Link } from 'react-router'
import { ProductRail } from './product-rail.tsx'
import { useSports } from './use-sports.ts'
import { GENDER_MENU, productListPath } from './catalog-links.ts'

// Ảnh minh hoạ tạm (cùng nguồn với seed); thay bằng ảnh thật khi có.
const GENDER_IMAGES: Record<string, string> = {
  MEN: 'https://placehold.co/800x1000/png?text=Nam',
  WOMEN: 'https://placehold.co/800x1000/png?text=N%E1%BB%AF',
  KIDS: 'https://placehold.co/800x1000/png?text=Tr%E1%BA%BB+em',
}

// Nút dạng viên thuốc dùng chung cho banner; màu truyền vào theo nền của banner
const PILL = 'rounded-full px-6 py-3 font-medium motion-safe:transition-colors'

/**
 * Banner chính. Chưa có ảnh nên dùng nền màu; khi có ảnh (tự host, có giấy phép) thì đặt `<img>` phủ
 * cả khối, có `fetchpriority="high"`, và giữ chữ ở trên. Khối chữ là phần tử LCP nên không ẩn lúc đầu.
 */
function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="-mx-4 -mt-8 flex min-h-[26rem] flex-col items-center justify-center gap-5 bg-neutral-900 px-6 py-16 text-center text-white sm:mx-0 sm:mt-0 md:min-h-[32rem]"
    >
      <p className="text-sm font-medium uppercase tracking-widest text-neutral-300">
        Hàng mới mỗi tuần
      </p>
      <h1
        id="hero-title"
        className="text-5xl font-black uppercase leading-none tracking-tight md:text-7xl"
      >
        Chạy xa hơn
        <br />
        mỗi ngày
      </h1>
      <p className="max-w-xl text-neutral-300 md:text-lg">
        Giày, quần áo và phụ kiện thể thao cho chạy bộ, tập luyện và sân bóng.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to={productListPath({ sort: 'newest' })}
          className={`${PILL} bg-white text-neutral-900 hover:bg-neutral-200`}
        >
          Xem hàng mới
        </Link>
        <a
          href="#gender-title"
          className={`${PILL} border border-white text-white hover:bg-white hover:text-neutral-900`}
        >
          Mua theo giới tính
        </a>
      </div>
    </section>
  )
}

function ShopByGender() {
  return (
    <section aria-labelledby="gender-title" className="space-y-4">
      <h2 id="gender-title" className="text-2xl font-bold">
        Mua theo giới tính
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} className="relative">
            <img src={GENDER_IMAGES[gender]} alt="" className="aspect-[4/5] w-full object-cover" />
            <Link
              to={productListPath({ gender })}
              className="absolute bottom-4 left-4 bg-white px-4 py-2 font-medium after:absolute after:inset-0"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Mỗi băng chuyền 12 sản phẩm: đủ vài lần bấm "xem tiếp", vẫn nhẹ cho trang chủ
const RAIL_LIMIT = 12

const RAILS = [
  { id: 'new-title', title: 'Hàng mới', params: { sort: 'newest' } },
  { id: 'featured-title', title: 'Nổi bật', params: {} },
  { id: 'sale-rail-title', title: 'Đang giảm giá', params: { onSale: 'true' } },
] as const

function Rail({ index }: { index: number }) {
  const rail = RAILS[index]
  if (!rail) return null
  const query = new URLSearchParams({ ...rail.params, limit: String(RAIL_LIMIT) }).toString()
  return (
    <ProductRail
      id={rail.id}
      title={rail.title}
      query={query}
      moreHref={productListPath(rail.params)}
    />
  )
}

function ShopBySport() {
  const sports = useSports()
  // Trang chủ không phụ thuộc API: lỗi thì chỉ ẩn phần này (như các băng chuyền)
  if (!sports.data || sports.data.length === 0) return null
  return (
    <section aria-labelledby="sport-title" className="space-y-4">
      <h2 id="sport-title" className="text-2xl font-bold">
        Mua theo môn
      </h2>
      <ul className="flex flex-wrap gap-3">
        {sports.data.map((sport) => (
          <li key={sport.id}>
            <Link
              to={productListPath({ sport: sport.slug })}
              className="block border border-neutral-300 px-5 py-2 hover:border-neutral-900"
            >
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SaleBanner() {
  return (
    <section
      aria-labelledby="sale-title"
      className="flex flex-col items-start gap-4 bg-red-700 px-8 py-12 text-white md:flex-row md:items-center md:justify-between"
    >
      <div className="space-y-2">
        <h2 id="sale-title" className="text-3xl font-black uppercase tracking-tight md:text-4xl">
          Đang giảm giá
        </h2>
        <p className="text-red-50">Giá sale đã gồm mức giảm; % giảm ghi trên từng sản phẩm.</p>
      </div>
      <Link
        to={productListPath({ onSale: 'true' })}
        className={`${PILL} bg-white text-red-800 hover:bg-neutral-100`}
      >
        Xem hàng sale
      </Link>
    </section>
  )
}

/** Trang chủ (WEB-04, M4.5): banner, ba băng chuyền sản phẩm, ô dẫn vào nhóm hàng. */
export function HomePage() {
  return (
    <div className="space-y-12">
      <title>Stride: đồ thể thao</title>
      <Hero />
      <Rail index={0} />
      <ShopByGender />
      <Rail index={1} />
      <ShopBySport />
      <SaleBanner />
      <Rail index={2} />
    </div>
  )
}
