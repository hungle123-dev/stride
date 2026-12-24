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
              src={`/campaign/sport-${sport.slug}.webp`}
              alt=""
              loading="lazy"
              className="size-full object-cover opacity-85"
              onError={(event) => event.currentTarget.remove()}
            />
            <Link
              to={productListPath({ sport: sport.slug })}
              className="font-display-caps absolute inset-x-0 bottom-0 bg-linear-to-t from-black/50 to-transparent px-6 pt-12 pb-5 text-3xl after:absolute after:inset-0 lg:text-5xl"
            >
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
