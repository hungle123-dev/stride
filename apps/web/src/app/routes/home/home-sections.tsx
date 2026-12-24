import { Link } from 'react-router'
import {
  productListPath,
  ShopByCategory,
  ShopByGender,
  ShopBySport,
} from '@/features/catalog/index.ts'
import { HomeRail } from './home-rail.tsx'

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

/**
 * Phần trang chủ nằm dưới màn hình đầu, tải riêng (WEB-13): khách vào thẳng trang danh sách hay
 * chi tiết không phải tải, và nội dung hiện sau không đẩy thứ khách đang nhìn.
 */
export function HomeSections() {
  return (
    <>
      <Collections />
      <ShopBySport />
      <HomeRail kind="sale" />
      <ShopByGender />
      <Promises />
      <ShopByCategory />
    </>
  )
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
