import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/client.ts'
import type { ProductDetail } from '../api/products.ts'
import { ColorwayPicker } from '../components/colorway-picker.tsx'
import { ErrorMessage } from '../components/error-message.tsx'
import { Price } from '../components/price.tsx'
import { SizeGrid } from '../components/size-grid.tsx'
import { SizeGuide } from '../components/size-guide.tsx'
import { useProduct } from '../hooks/use-product.ts'
import { productListPath } from '../lib/catalog-links.ts'
import { BADGE_LABELS, labelOf } from '../lib/labels.ts'
import { NotFoundPage } from './not-found-page.tsx'

function Breadcrumb({ path }: { path: ProductDetail['categoryPath'] }) {
  return (
    <nav aria-label="Đường dẫn" className="text-sm text-neutral-600">
      <ol className="flex flex-wrap gap-2">
        {path.map((category, index) => (
          <li key={category.slug} className="flex gap-2">
            {index > 0 && <span aria-hidden="true">/</span>}
            <Link to={productListPath({ category: category.slug })} className="hover:underline">
              {category.name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function ProductView({ product }: { product: ProductDetail }) {
  const [params, setParams] = useSearchParams()
  const [skuId, setSkuId] = useState<string | null>(null)
  // `mau` lạ hoặc thiếu thì lấy phối màu đầu tiên; API bảo đảm luôn có ít nhất một
  const colorway =
    product.colorways.find((c) => c.styleCode === params.get('mau')) ?? product.colorways[0]
  if (colorway === undefined) return null

  const selectColorway = (styleCode: string) => {
    setSkuId(null)
    // replace: đổi phối màu không thêm mục lịch sử, Back vẫn về trang danh sách
    setParams({ mau: styleCode }, { replace: true })
  }

  return (
    <article className="grid gap-8 md:grid-cols-[3fr_2fr]">
      <title>{`${product.name} | Stride`}</title>
      <ul className="grid grid-cols-2 gap-2" aria-label={`Ảnh ${colorway.name}`}>
        {colorway.images.map((image) => (
          <li key={image.url}>
            <img src={image.url} alt={image.alt} className="aspect-square w-full object-cover" />
          </li>
        ))}
      </ul>
      <div className="space-y-6">
        <Breadcrumb path={product.categoryPath} />
        <div>
          <h1 className="text-2xl font-bold">{product.name}</h1>
          <p className="text-neutral-600">{colorway.name}</p>
          {colorway.badges.length > 0 && (
            <p className="mt-2 flex gap-2 text-xs font-semibold">
              {colorway.badges.map((badge) => (
                <span key={badge} className="bg-neutral-100 px-2 py-1">
                  {labelOf(BADGE_LABELS, badge)}
                </span>
              ))}
            </p>
          )}
        </div>
        <Price
          price={colorway.price}
          salePrice={colorway.salePrice}
          discountPercent={colorway.discountPercent}
        />
        <ColorwayPicker
          colorways={product.colorways}
          selected={colorway.styleCode}
          onSelect={selectColorway}
        />
        <SizeGrid sizes={colorway.sizes} selected={skuId} onSelect={setSkuId} />
        <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
        {/* Giỏ hàng có từ M3 (FR-CART); nút để sẵn chỗ trong bố cục */}
        <div>
          <button
            type="button"
            disabled
            aria-describedby="cart-soon"
            className="w-full bg-neutral-900 py-4 font-medium text-white disabled:opacity-50"
          >
            Thêm vào giỏ
          </button>
          <p id="cart-soon" className="mt-2 text-sm text-neutral-600">
            Giỏ hàng sắp ra mắt.
          </p>
        </div>
        {product.description && <p className="text-neutral-700">{product.description}</p>}
      </div>
    </article>
  )
}

/** Trang chi tiết (WEB-03): `/san-pham/{slug}?mau={styleCode}`. */
export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const product = useProduct(slug)

  if (product.isPending) return <p>Đang tải sản phẩm…</p>
  if (product.isError) {
    if (product.error instanceof ApiError && product.error.status === 404) return <NotFoundPage />
    return <ErrorMessage what="sản phẩm" error={product.error} />
  }
  return <ProductView product={product.data} />
}
