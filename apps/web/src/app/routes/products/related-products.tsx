import { productListPath, ProductRail, type ProductDetail } from '@/features/catalog/index.ts'

/** Sản phẩm cùng danh mục, trừ sản phẩm đang xem. */
export function RelatedProducts({ product }: { product: ProductDetail }) {
  const category = product.categoryPath.at(-1)?.slug
  if (category === undefined) return null
  return (
    <div className="mt-21">
      <ProductRail
        id="related-title"
        title="Có thể bạn cũng thích"
        query={new URLSearchParams({ category, limit: '12' }).toString()}
        moreHref={productListPath({ category })}
        excludeSlug={product.slug}
      />
    </div>
  )
}
