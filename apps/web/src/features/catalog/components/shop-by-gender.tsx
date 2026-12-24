import { Link } from 'react-router'
import { GENDER_MENU, productListPath } from '@/features/catalog/utils/catalog-links.ts'
import { COVER_LINK } from '@/features/catalog/utils/cover-link.ts'

// Ảnh minh hoạ tạm (cùng nguồn với seed); thay bằng ảnh thật khi có.
const GENDER_IMAGES: Record<string, string> = {
  MEN: 'https://placehold.co/800x1000/png?text=Nam',
  WOMEN: 'https://placehold.co/800x1000/png?text=N%E1%BB%AF',
  KIDS: 'https://placehold.co/800x1000/png?text=Tr%E1%BA%BB+em',
}

export function ShopByGender() {
  return (
    <section aria-labelledby="gender-title">
      <h2 id="gender-title" className="mb-6 text-2xl font-medium">
        Mua theo giới tính
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} className="relative">
            {/* Ảnh dưới màn hình đầu: tải lười */}
            <img
              src={GENDER_IMAGES[gender]}
              alt=""
              loading="lazy"
              className="aspect-[4/5] w-full bg-neutral-100 object-cover"
            />
            <Link
              to={productListPath({ gender })}
              className={`absolute bottom-6 left-6 inline-flex h-10 items-center rounded-full bg-white px-5 font-medium hover:bg-neutral-300 ${COVER_LINK}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
