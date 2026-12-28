import { Link } from 'react-router'
import { useSports } from '@/features/catalog/api/use-sports.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'

/** Ô ảnh theo môn; ảnh trong `public/campaign/`, môn chưa có ảnh thì ô nền tối. */
export function ShopBySport() {
  const sports = useSports().data ?? []
  // Trang chủ không phụ thuộc API: lỗi thì chỉ ẩn phần này (như các băng chuyền)
  if (sports.length === 0) return null
  return (
    <section aria-labelledby="sport-title">
      <h2 id="sport-title" className="mb-6 text-2xl font-semibold tracking-tight lg:text-3xl">
        Chọn theo môn thể thao
      </h2>
      <ul className="grid grid-cols-2 gap-3.5 md:grid-cols-3">
        {sports.map((sport) => (
          <li key={sport.id} className="relative aspect-4/5 overflow-hidden bg-ink text-white">
            <img
              src={`/campaign/sport-${sport.slug === 'tap-gym' ? 'tap-luyen' : sport.slug}.webp`}
              alt=""
              loading="lazy"
              className="size-full object-cover opacity-85"
              onError={(event) => {
                event.currentTarget.hidden = true
              }}
            />
            <Link
              to={productListPath({ sport: sport.slug })}
              className="font-display-caps absolute inset-0 focus-visible:-outline-offset-4 flex items-end bg-linear-to-t from-black/50 to-transparent px-3 pb-4 text-2xl sm:px-6 sm:pb-5 sm:text-3xl lg:text-5xl"
            >
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
