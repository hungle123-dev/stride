import { Link } from 'react-router'
import { productListPath } from './catalog-links.ts'
import { COVER_LINK } from './cover-link.ts'
import { useCategories } from './use-categories.ts'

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
