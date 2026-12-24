import { Link } from 'react-router'
import { GENDER_MENU, productListPath } from '@/features/catalog/utils/catalog-links.ts'
import { COVER_LINK } from '@/features/catalog/utils/cover-link.ts'

// Chưa có ảnh chụp thật: ô nền tối thay cho ảnh giữ chỗ có chữ. Có ảnh thì đặt <img> phủ kín ô.
export function ShopByGender() {
  return (
    <section aria-labelledby="gender-title">
      <h2 id="gender-title" className="mb-6 text-2xl font-medium">
        Mua cho ai?
      </h2>
      <ul className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {GENDER_MENU.map(({ gender, label }) => (
          <li
            key={gender}
            className="relative aspect-video bg-neutral-700 even:bg-neutral-600 sm:aspect-square"
          >
            <Link
              to={productListPath({ gender })}
              className={`absolute bottom-4 left-4 inline-flex h-10 items-center rounded-full bg-white px-6 font-medium hover:bg-neutral-300 lg:bottom-9 lg:left-9 ${COVER_LINK}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
