import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { productListPath, ShopByCategory } from '@/features/catalog/index.ts'
import { HomeRail } from './home/home-rail.tsx'

const HomeSections = lazy(async () => ({
  default: (await import('./home/home-sections.tsx')).HomeSections,
}))

// Nút trên nền tối: đảo màu so với nút thường (10-quy-uoc-code mục 3.6)
const ON_DARK =
  'inline-flex h-11.5 items-center rounded-full px-6 font-medium motion-safe:transition-colors'

/** Trang chủ (WEB-04, UI-03): banner, danh mục, hàng mới, rồi các phần dẫn vào nhóm hàng. */
export function HomePage() {
  return (
    <div className="space-y-15 lg:space-y-21">
      <title>Stride: đồ thể thao</title>
      <Hero />
      <ShopByCategory />
      <HomeRail kind="new" />
      <Suspense fallback={null}>
        <HomeSections />
      </Suspense>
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
      <h1 id="hero-title" className="font-display-caps text-6xl leading-[1.2] md:text-8xl">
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
