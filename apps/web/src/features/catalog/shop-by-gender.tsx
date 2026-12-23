import { Link } from 'react-router'
import { GENDER_MENU, productListPath } from './catalog-links.ts'
import { COVER_LINK } from './cover-link.ts'

// Ảnh minh hoạ tạm (cùng nguồn với seed); thay bằng ảnh thật khi có.
const GENDER_IMAGES: Record<string, string> = {
  MEN: 'https://placehold.co/800x1000/png?text=Nam',
  WOMEN: 'https://placehold.co/800x1000/png?text=N%E1%BB%AF',
  KIDS: 'https://placehold.co/800x1000/png?text=Tr%E1%BA%BB+em',
}

export function ShopByGender() {
  return (
    <section aria-labelledby="gender-title" className="space-y-4">
      <h2 id="gender-title" className="text-2xl font-bold">
        Mua theo giới tính
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} className="group relative overflow-hidden">
            {/* Ảnh dưới màn hình đầu: tải lười. Phóng nhẹ khi rê chuột, chỉ khi không giảm chuyển động */}
            <img
              src={GENDER_IMAGES[gender]}
              alt=""
              loading="lazy"
              className="aspect-[4/5] w-full bg-neutral-100 object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
            />
            <Link
              to={productListPath({ gender })}
              className={`absolute bottom-4 left-4 rounded-full bg-white px-5 py-2 font-medium ${COVER_LINK}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
