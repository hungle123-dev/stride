import { Suspense, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { BADGE_LABELS, labelOf } from '../../shared/labels.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Price } from '../../shared/ui/price.tsx'
import { AddToCart } from '../cart/index.ts'
import { FavoriteButton } from '../favorites/index.ts'
import { ReviewSection } from '../reviews/index.ts'
import { productListPath } from './catalog-links.ts'
import { ColorwayPicker } from './colorway-picker.tsx'
import type { Colorway, ProductDetail } from './products-api.ts'
import { SizeGrid } from './size-grid.tsx'
import { SizeGuide } from './size-guide.tsx'
import { useProduct } from './use-products.ts'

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

// Ảnh đầu là ảnh chính (LCP): to hơn ở màn hẹp và tải trước; ảnh sau tải lười để không giành băng thông
function Gallery({ colorway }: { colorway: Colorway }) {
  return (
    <ul className="grid grid-cols-2 gap-2" aria-label={`Ảnh ${colorway.name}`}>
      {colorway.images.map((image, index) => (
        <li key={image.url} className={index === 0 ? 'col-span-2 md:col-span-1' : undefined}>
          <img
            src={image.url}
            alt={image.alt}
            className="aspect-square w-full bg-neutral-100 object-cover"
            {...(index === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
          />
        </li>
      ))}
    </ul>
  )
}

// Khung giữ chỗ cùng bố cục với trang thật, để nội dung tải xong không đẩy gì đi chỗ khác
function DetailSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-8 md:grid-cols-[3fr_2fr]">
      <p className="sr-only">Đang tải sản phẩm…</p>
      <div aria-hidden="true" className="grid grid-cols-2 gap-2">
        <div className="col-span-2 aspect-square bg-neutral-100 md:col-span-1" />
        <div className="aspect-square bg-neutral-100" />
      </div>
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
      <article className="grid gap-8 md:grid-cols-[3fr_2fr]">
        <title>{`${product.name} | Stride`}</title>
        <Gallery colorway={colorway} />
        <div className="space-y-6">
          <Breadcrumb path={product.categoryPath} />
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <FavoriteButton slug={product.slug} productName={product.name} />
          </div>
          <div>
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
          {/* key: đổi size thì bỏ thông báo của size trước */}
          <AddToCart key={skuId ?? 'none'} skuId={skuId} />
          {product.description && <p className="text-neutral-700">{product.description}</p>}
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
