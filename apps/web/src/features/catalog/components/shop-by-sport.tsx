import { Link } from 'react-router'
import { useSports } from '@/features/catalog/api/use-sports.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'
import { COVER_LINK } from '@/features/catalog/utils/cover-link.ts'

export function ShopBySport() {
  const sports = useSports().data ?? []
  // Trang chủ không phụ thuộc API: lỗi thì chỉ ẩn phần này (như các băng chuyền)
  if (sports.length === 0) return null
  return (
    <section aria-labelledby="sport-title">
      <h2 id="sport-title" className="mb-6 text-2xl font-medium">
        Mua theo môn
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {sports.map((sport) => (
          <li
            key={sport.id}
            className="relative flex aspect-square items-end bg-neutral-800 p-4 text-white hover:bg-neutral-600 motion-safe:transition-colors"
          >
            <Link
              to={productListPath({ sport: sport.slug })}
              className={`font-display-caps text-3xl ${COVER_LINK}`}
            >
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
