import { lazy, Suspense, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { StickyBar } from '@/components/ui/sticky-bar.tsx'
import { AddToCart } from '@/features/cart/index.ts'
import {
  ColorwayPicker,
  IMAGE_BOX,
  ProductGallery,
  SizeGrid,
  useProduct,
  type ProductDetail,
} from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { isNotFound } from '@/lib/api-client.ts'
import { ProductHeading } from './product-heading.tsx'
import { ProductInfo } from './product-info.tsx'

// Slug sai là chuyện hiếm: tải riêng, không tính vào JS tải ngay (WEB-13)
const NotFoundPage = lazy(async () => ({
  default: (await import('@/app/routes/not-found-page.tsx')).NotFoundPage,
}))

// Nằm cuối trang, không cần cho lần vẽ đầu
const RelatedProducts = lazy(async () => ({
  default: (await import('./related-products.tsx')).RelatedProducts,
}))

// Màn rộng: ảnh bên trái, cột mua 456 px bên phải. Màn hẹp: tên và giá, ảnh, rồi phần mua.
// Khung chờ dùng cùng lưới để tải xong không nhảy
const LAYOUT =
  'mx-auto grid max-w-[1240px] items-start gap-x-15 gap-y-6 lg:grid-cols-[minmax(0,1fr)_28.5rem] lg:grid-rows-[auto_1fr]'
const GALLERY = 'min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1'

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

function DetailSkeleton() {
  return (
    <div aria-busy="true" className={LAYOUT}>
      <p className="sr-only">Đang tải sản phẩm…</p>
      <div aria-hidden="true" className="space-y-2 lg:col-start-2">
        <div className="h-8 w-3/4 bg-neutral-100" />
        <div className="h-6 w-1/3 bg-neutral-100" />
        <div className="h-5" />
        <div className="h-6 w-1/4 bg-neutral-100" />
      </div>
      <div aria-hidden="true" className={GALLERY}>
        <div className={IMAGE_BOX} />
      </div>
      <div aria-hidden="true" className="h-40 bg-neutral-100 lg:col-start-2" />
    </div>
  )
}

function ProductView({ product }: { product: ProductDetail }) {
  const [params, setParams] = useSearchParams()
  const [skuId, setSkuId] = useState<string | null>(null)
  const [sizeMissing, setSizeMissing] = useState(false)
  // `mau` lạ hoặc thiếu thì lấy phối màu đầu tiên; API bảo đảm luôn có ít nhất một
  const colorway =
    product.colorways.find((c) => c.styleCode === params.get('mau')) ?? product.colorways[0]
  if (colorway === undefined) return null

  const selectSize = (id: string | null) => {
    setSkuId(id)
    setSizeMissing(false)
  }
  const selectColorway = (styleCode: string) => {
    selectSize(null)
    // replace: đổi phối màu không thêm mục lịch sử, Back vẫn về trang danh sách
    setParams({ mau: styleCode }, { replace: true, preventScrollReset: true })
  }

  return (
    <>
      <article className={LAYOUT}>
        <title>{`${product.name} | Stride`}</title>
        <div className="lg:col-start-2">
          <ProductHeading product={product} colorway={colorway} />
        </div>
        <div className={GALLERY}>
          <ProductGallery key={colorway.styleCode} colorway={colorway} />
        </div>
        <div className="space-y-9 lg:col-start-2">
          <ColorwayPicker
            colorways={product.colorways}
            selected={colorway.styleCode}
            onSelect={selectColorway}
          />
          <SizeGrid
            sizes={colorway.sizes}
            selected={skuId}
            onSelect={selectSize}
            missing={sizeMissing}
          />
          <StickyBar className="flex gap-2 lg:flex-col">
            <div className="flex-1">
              <AddToCart
                product={{ name: product.name, colorway }}
                skuId={skuId}
                onSizeMissing={() => setSizeMissing(true)}
              />
            </div>
            <FavoriteButton slug={product.slug} productName={product.name} look="wide" />
          </StickyBar>
          <ProductInfo product={product} colorway={colorway} />
        </div>
      </article>
      <Suspense fallback={null}>
        <RelatedProducts product={product} />
      </Suspense>
    </>
  )
}
