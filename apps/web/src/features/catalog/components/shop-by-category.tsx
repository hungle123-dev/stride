import { Link } from 'react-router'
import { useCategories } from '@/features/catalog/api/use-categories.ts'
import { productListPath } from '@/features/catalog/utils/catalog-links.ts'

// Màn hẹp: một hàng vuốt ngang, tràn ra mép để thấy là còn nữa. Màn rộng đủ chỗ thì xuống dòng
const ROW =
  'flex gap-2 max-lg:-mx-6 max-lg:overflow-x-auto max-lg:px-6 max-lg:[scrollbar-width:none] lg:flex-wrap'
const PILL =
  'inline-flex h-11.5 shrink-0 whitespace-nowrap items-center rounded-full px-6 font-medium'
// Gần bằng số danh mục và độ dài tên thật, để hàng nút không đổi chiều cao khi tải xong (CLS)
const PLACEHOLDER_WIDTHS = [108, 112, 112, 108, 120, 72, 128, 176, 124, 104, 88, 80, 80]

// Danh mục cấp 2 lấy từ cây danh mục; header đã tải cây này nên không gọi thêm
export function ShopByCategory() {
  const { data, isError } = useCategories()
  const categories = (data ?? []).flatMap((root) => root.children)
  if (isError || data?.length === 0) return null
  return (
    <section aria-labelledby="category-title">
      <h2 id="category-title" className="mb-6 text-2xl font-medium">
        Danh mục phổ biến
      </h2>
      {data === undefined && (
        <div aria-hidden="true" className={ROW}>
          {PLACEHOLDER_WIDTHS.map((width, index) => (
            <span key={index} className={`${PILL} bg-neutral-100`} style={{ width }} />
          ))}
        </div>
      )}
      <ul className={data === undefined ? 'hidden' : ROW}>
        {categories.map((category) => (
          <li key={category.id}>
            <Link
              to={productListPath({ category: category.slug })}
              className={`${PILL} border border-neutral-300 hover:border-ink motion-safe:transition-colors`}
            >
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
