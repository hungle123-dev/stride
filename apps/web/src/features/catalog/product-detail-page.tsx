import { Suspense, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { BADGE_LABELS, labelOf } from '../../shared/labels.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { Disclosure } from '../../shared/ui/disclosure.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Price } from '../../shared/ui/price.tsx'
import { AddToCart } from '../cart/index.ts'
import { FavoriteButton } from '../favorites/index.ts'
import { ReviewSection } from '../reviews/index.ts'
import { productListPath } from './catalog-links.ts'
import { ColorwayPicker } from './colorway-picker.tsx'
import { ProductGallery } from './product-gallery.tsx'
import type { ProductDetail } from './products-api.ts'
import { SizeGrid } from './size-grid.tsx'
import { SizeGuide } from './size-guide.tsx'
import { useProduct } from './use-products.ts'

// Ảnh bên trái, cột mua 456 px bên phải; cùng lưới cho khung chờ để tải xong không nhảy
const LAYOUT =
  'mx-auto grid max-w-[1240px] items-start gap-9 lg:grid-cols-[minmax(0,1fr)_28.5rem] lg:gap-15'

function Breadcrumb({ path }: { path: ProductDetail['categoryPath'] }) {
  return (
    <nav aria-label="Đường dẫn" className="mb-3 text-sm text-neutral-500">
      <ol className="flex flex-wrap gap-2">
        {path.map((category, index) => (
          <li key={category.slug} className="flex gap-2">
            {index > 0 && <span aria-hidden="true">/</span>}
            <Link to={productListPath({ category: category.slug })} className="hover:text-ink">
              {category.name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" className={LAYOUT}>
      <p className="sr-only">Đang tải sản phẩm…</p>
      <div aria-hidden="true" className="aspect-square rounded-lg bg-neutral-100" />
      <div aria-hidden="true" className="space-y-4">
        <div className="h-4 w-1/3 bg-neutral-100" />
        <div className="h-8 w-3/4 bg-neutral-100" />
        <div className="h-6 w-1/4 bg-neutral-100" />
        <div className="h-40 bg-neutral-100" />
      </div>
    </div>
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
    <>
      <article className={LAYOUT}>
        <title>{`${product.name} | Stride`}</title>
        <ProductGallery key={colorway.styleCode} colorway={colorway} />
        <div className="space-y-9">
          <div>
            <Breadcrumb path={product.categoryPath} />
            {colorway.badges.length > 0 && (
              <p className="flex gap-2 font-medium text-accent">
                {colorway.badges.map((badge) => (
                  <span key={badge}>{labelOf(BADGE_LABELS, badge)}</span>
                ))}
              </p>
            )}
            <h1 className="text-2xl font-medium">{product.name}</h1>
            <p className="font-medium text-neutral-500">{colorway.name}</p>
            <div className="mt-4">
              <Price
                price={colorway.price}
                salePrice={colorway.salePrice}
                discountPercent={colorway.discountPercent}
              />
            </div>
          </div>
          <ColorwayPicker
            colorways={product.colorways}
            selected={colorway.styleCode}
            onSelect={selectColorway}
          />
          <SizeGrid sizes={colorway.sizes} selected={skuId} onSelect={setSkuId} />
          <div className="space-y-3">
            {/* key: đổi size thì bỏ thông báo của size trước */}
            <AddToCart key={skuId ?? 'none'} skuId={skuId} />
            <FavoriteButton slug={product.slug} productName={product.name} wide />
          </div>
          <div className="border-t border-neutral-200 pt-6">
            {product.description && (
              <Disclosure title="Mô tả sản phẩm">
                <p className="text-neutral-700">{product.description}</p>
                <p className="mt-3 text-sm text-neutral-500">Mã: {colorway.styleCode}</p>
              </Disclosure>
            )}
            <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
            <Disclosure title="Giao hàng và huỷ đơn" open={false}>
              <p className="text-neutral-700">
                Thanh toán khi nhận hàng hoặc trả online qua VNPay. Phí giao hàng tính ở giỏ hàng
                theo tổng tiền. Đơn còn chờ xác nhận thì huỷ miễn phí trong mục Đơn của tôi.
              </p>
            </Disclosure>
          </div>
        </div>
      </article>
      {/* fallback rỗng: chunk nhỏ, tải gần như ngay; khung chờ chỉ làm trang giật thêm một lần */}
      <Suspense fallback={null}>
        <ReviewSection slug={product.slug} />
      </Suspense>
    </>
  )
}

/** Trang chi tiết (WEB-03): `/san-pham/{slug}?mau={styleCode}`. */
export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const product = useProduct(slug)

  if (product.isPending) return <DetailSkeleton />
  if (product.isError) {
    if (isNotFound(product.error)) return <NotFoundPage />
    return <ErrorMessage what="sản phẩm" error={product.error} />
  }
  return <ProductView product={product.data} />
}
