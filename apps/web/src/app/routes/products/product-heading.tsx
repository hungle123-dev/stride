import { Suspense } from 'react'
import { Link } from 'react-router'
import { Price } from '@/components/display/price.tsx'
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
  return (
    <nav aria-label="Đường dẫn" className="text-neutral-500">
      <ol className="flex flex-wrap">
        {product.categoryPath.map((category) => (
          <li key={category.slug}>
            <Link to={productListPath({ category: category.slug })} className="hover:text-ink">
              {category.name}
            </Link>
            <span aria-hidden="true">&nbsp;·&nbsp;</span>
          </li>
        ))}
        <li>{labelOf(GENDER_LABELS, product.gender)}</li>
      </ol>
    </nav>
  )
}
