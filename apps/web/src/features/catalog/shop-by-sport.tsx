import { Link } from 'react-router'
import { productListPath } from './catalog-links.ts'
import { COVER_LINK } from './cover-link.ts'
import { useSports } from './use-sports.ts'

export function ShopBySport() {
  const sports = useSports().data ?? []
  // Trang chủ không phụ thuộc API: lỗi thì chỉ ẩn phần này (như các băng chuyền)
  if (sports.length === 0) return null
  return (
    <section aria-labelledby="sport-title" className="space-y-4">
      <h2 id="sport-title" className="text-2xl font-bold">
        Mua theo môn
      </h2>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {sports.map((sport) => (
          <li
            key={sport.id}
            className="relative flex min-h-24 items-end bg-neutral-900 p-4 text-white hover:bg-neutral-700 motion-safe:transition-colors"
          >
            <Link to={productListPath({ sport: sport.slug })} className={`font-bold ${COVER_LINK}`}>
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
