import { Suspense } from 'react'
import { Price } from '@/components/display/price.tsx'
import { Breadcrumb } from '@/components/navigation/breadcrumb.tsx'
import { productListPath, type Colorway, type ProductDetail } from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { RatingLine } from '@/features/reviews/index.ts'
import { BADGE_LABELS, GENDER_LABELS, labelOf } from '@/utils/labels.ts'

/** Nhãn, tên, loại hàng, điểm đánh giá và giá. */
export function ProductHeading({
  product,
  colorway,
}: {
  product: ProductDetail
  colorway: Colorway
}) {
  return (
    <div>
      <div className="flex items-start justify-between gap-4 text-sm">
        <ProductKind product={product} />
        <FavoriteButton slug={product.slug} productName={product.name} look="text" />
      </div>
      {colorway.badges.length > 0 && (
        <p className="mt-2 flex gap-2 text-sm font-medium text-accent">
          {colorway.badges.map((badge) => (
            <span key={badge}>{labelOf(BADGE_LABELS, badge)}</span>
          ))}
        </p>
      )}
      <h1 className="mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">{product.name}</h1>
      <div className="mt-2 text-lg">
        <Price
          price={colorway.price}
          salePrice={colorway.salePrice}
          discountPercent={colorway.discountPercent}
        />
      </div>
      {/* Chiều cao cố định: điểm đánh giá tải sau, hiện ra không đẩy phần dưới xuống (CLS) */}
      <p className="mt-2 h-5 text-sm text-neutral-500">
        <Suspense fallback={null}>
          <RatingLine slug={product.slug} />
        </Suspense>
      </p>
    </div>
  )
}

/** Loại hàng dưới tên sản phẩm: "Giày · Chạy bộ · Nam", mỗi danh mục dẫn về trang danh sách. */
function ProductKind({ product }: { product: ProductDetail }) {
  const categories = product.categoryPath.map((category) => ({
    label: category.name,
    to: productListPath({ category: category.slug }),
  }))
  return (
    <Breadcrumb
      items={[...categories, { label: labelOf(GENDER_LABELS, product.gender) }]}
      separator="·"
    />
  )
}
