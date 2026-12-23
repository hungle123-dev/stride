import { Link } from 'react-router'
import { GENDER_MENU, productListPath } from './catalog-links.ts'
import { useCategories } from './use-categories.ts'
import { useSports } from './use-sports.ts'

// Ô dẫn vào nhóm hàng trên trang chủ (WEB-21). Mỗi ô là một link phủ cả ô (`after:inset-0`): bấm đâu
// cũng mở được, nhưng chỉ một điểm dừng khi Tab, và tên link chỉ là tên nhóm.
const COVER_LINK = 'after:absolute after:inset-0'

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

// Loại hàng cấp 1 (Giày, Quần áo, Phụ kiện) lấy từ cây danh mục; header đã tải cây này nên không gọi thêm
export function ShopByCategory() {
  const categories = useCategories().data ?? []
  if (categories.length === 0) return null
  return (
    <section aria-labelledby="category-title" className="space-y-4">
      <h2 id="category-title" className="text-2xl font-bold">
        Mua theo loại hàng
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {categories.map((category) => (
          <li
            key={category.id}
            className="relative flex min-h-36 flex-col justify-end gap-1 bg-neutral-100 p-6 hover:bg-neutral-200 motion-safe:transition-colors"
          >
            <Link
              to={productListPath({ category: category.slug })}
              className={`text-2xl font-black uppercase tracking-tight ${COVER_LINK}`}
            >
              {category.name}
            </Link>
            {category.children.length > 0 && (
              <p className="text-sm text-neutral-600">
                {category.children.map((child) => child.name).join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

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
