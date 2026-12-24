import { Link } from 'react-router'
import { useCategories } from '@/features/catalog/api/use-categories.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'
import { COVER_LINK } from '@/features/catalog/utils/cover-link.ts'

// Loại hàng cấp 1 (Giày, Quần áo, Phụ kiện) lấy từ cây danh mục; header đã tải cây này nên không gọi thêm
export function ShopByCategory() {
  const categories = useCategories().data ?? []
  if (categories.length === 0) return null
  return (
    <section aria-labelledby="category-title">
      <h2 id="category-title" className="mb-6 text-2xl font-medium">
        Mua theo loại hàng
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {categories.map((category) => (
          <li
            key={category.id}
            className="relative flex min-h-48 flex-col justify-end gap-2 bg-neutral-100 p-6 hover:bg-neutral-200 motion-safe:transition-colors"
          >
            <Link
              to={productListPath({ category: category.slug })}
              className={`font-display-caps text-4xl ${COVER_LINK}`}
            >
              {category.name}
            </Link>
            {category.children.length > 0 && (
              <p className="text-sm text-neutral-500">
                {category.children.map((child) => child.name).join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
