import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { useSports } from '@/features/catalog/api/use-sports.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'
import { COVER_LINK } from '@/features/catalog/utils/cover-link.ts'

const DARK = 'bg-ink text-white hover:bg-neutral-700'
const LIGHT = 'bg-neutral-100 hover:bg-neutral-200'

// Ô đen, ô xám xen kẽ. Lưới hai cột ở màn hẹp đảo màu theo từng hàng, thành bàn cờ
function tone(index: number): string {
  const wide = index % 2 === 0
  const narrow = (index + Math.floor(index / 2)) % 2 === 0
  if (wide === narrow) return wide ? DARK : LIGHT
  return wide
    ? `${LIGHT} md:bg-ink md:text-white md:hover:bg-neutral-700`
    : `${DARK} md:bg-neutral-100 md:text-ink md:hover:bg-neutral-200`
}

export function ShopBySport() {
  const sports = useSports().data ?? []
  // Trang chủ không phụ thuộc API: lỗi thì chỉ ẩn phần này (như các băng chuyền)
  if (sports.length === 0) return null
  return (
    <section aria-labelledby="sport-title">
      <h2 id="sport-title" className="mb-6 text-2xl font-medium">
        Mua theo môn thể thao
      </h2>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6 lg:gap-3">
        {sports.map((sport, index) => (
          <li
            key={sport.id}
            className={`relative flex aspect-square flex-col justify-between p-4 lg:aspect-3/4 lg:p-6 motion-safe:transition-colors ${tone(index)}`}
          >
            <Icon name="arrow-right" className="size-5" />
            <Link
              to={productListPath({ sport: sport.slug })}
              className={`font-display-caps text-3xl lg:text-4xl ${COVER_LINK}`}
            >
              {sport.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
