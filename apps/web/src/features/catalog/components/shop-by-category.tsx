import { Link } from 'react-router'
import { useCategories } from '@/features/catalog/api/use-categories.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'

// Danh mục cấp 2 lấy từ cây danh mục; header đã tải cây này nên không gọi thêm
export function ShopByCategory() {
  const categories = (useCategories().data ?? []).flatMap((root) => root.children)
  if (categories.length === 0) return null
  return (
    <section aria-labelledby="category-title">
      <h2 id="category-title" className="mb-6 text-2xl font-medium">
        Danh mục phổ biến
      </h2>
      <ul className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              to={productListPath({ category: category.slug })}
              className="inline-flex h-11.5 items-center rounded-full border border-neutral-300 px-6 font-medium text-neutral-500 hover:border-ink hover:text-ink motion-safe:transition-colors"
            >
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
