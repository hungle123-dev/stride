import { Suspense } from 'react'
import { Price } from '@/components/display/price.tsx'
import { Breadcrumb } from '@/components/navigation/breadcrumb.tsx'
import { productListPath, type Colorway, type ProductDetail } from '@/features/catalog/index.ts'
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
      {colorway.badges.length > 0 && (
        <p className="flex gap-2 font-medium text-accent">
          {colorway.badges.map((badge) => (
            <span key={badge}>{labelOf(BADGE_LABELS, badge)}</span>
          ))}
        </p>
      )}
      <h1 className="text-2xl font-medium">{product.name}</h1>
      <ProductKind product={product} />
      {/* Chiều cao cố định: điểm đánh giá tải sau, hiện ra không đẩy giá xuống (CLS) */}
      <p className="my-2 h-5 text-sm text-neutral-500">
        <Suspense fallback={null}>
          <RatingLine slug={product.slug} />
        </Suspense>
      </p>
      <Price
        price={colorway.price}
        salePrice={colorway.salePrice}
        discountPercent={colorway.discountPercent}
      />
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
