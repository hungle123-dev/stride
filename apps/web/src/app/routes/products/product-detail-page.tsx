import { Suspense, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { NotFoundPage } from '@/app/routes/not-found-page.tsx'
import { Disclosure } from '@/components/ui/disclosure.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Price } from '@/components/ui/price.tsx'
import { AddToCart } from '@/features/cart/index.ts'
import {
  ColorwayPicker,
  IMAGE_BOX,
  ProductGallery,
  productListPath,
  ProductRail,
  SizeGrid,
  SizeGuide,
  useProduct,
  type ProductDetail,
} from '@/features/catalog/index.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import { RatingLine, ReviewSection } from '@/features/reviews/index.ts'
import { isNotFound } from '@/lib/api-client.ts'
import { BADGE_LABELS, GENDER_LABELS, labelOf } from '@/utils/labels.ts'

// Màn rộng: ảnh bên trái, cột mua 456 px bên phải. Màn hẹp: tên và giá, ảnh, rồi phần mua.
// Khung chờ dùng cùng lưới để tải xong không nhảy
const LAYOUT =
  'mx-auto grid max-w-[1240px] items-start gap-x-15 gap-y-6 lg:grid-cols-[minmax(0,1fr)_28.5rem] lg:grid-rows-[auto_1fr]'
const GALLERY = 'min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1'

// Màn hẹp: thanh mua dính đáy màn hình, như mock. `data-buy-bar` để khung trang chừa chỗ bên dưới
const BUY_BAR =
  'flex gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-neutral-200 max-lg:bg-white max-lg:px-6 max-lg:py-3 lg:flex-col'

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

type Colorway = ProductDetail['colorways'][number]

function ProductHeading({ product, colorway }: { product: ProductDetail; colorway: Colorway }) {
  return (
    <div className="lg:col-start-2">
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

function ProductInfo({ product, colorway }: { product: ProductDetail; colorway: Colorway }) {
  return (
    <div className="space-y-9">
      {/* Phí và ngưỡng miễn phí là cấu hình ở server (BR-07), nên không ghi số ở đây */}
      <div className="rounded-lg bg-neutral-100 p-6 text-sm">
        <p className="font-medium">Phí giao hàng tính ở giỏ hàng theo tổng tiền</p>
        <p className="text-neutral-600">
          Thanh toán khi nhận hàng hoặc qua VNPay. Huỷ miễn phí khi đơn còn chờ xác nhận.
        </p>
      </div>
      <div className="space-y-4">
        {product.description && <p>{product.description}</p>}
        <ul className="list-disc space-y-1 pl-5">
          <li>Màu hiển thị: {colorway.name}</li>
          <li>Mã: {colorway.styleCode}</li>
        </ul>
      </div>
      <div className="border-t border-neutral-200 pt-6">
        <SizeGuide sizes={colorway.sizes.map((size) => size.size)} />
        <Disclosure title="Giao hàng & huỷ đơn" open={false}>
          <p className="text-neutral-700">
            Bạn xem phí giao hàng trong giỏ trước khi đặt. Đơn còn chờ xác nhận thì tự huỷ được
            trong mục Đơn hàng; đơn trả online chưa thanh toán trong thời hạn sẽ tự huỷ.
          </p>
        </Disclosure>
        {/* fallback rỗng: chunk nhỏ, tải gần như ngay; khung chờ chỉ làm trang giật thêm một lần */}
        <Suspense fallback={null}>
          <ReviewSection slug={product.slug} />
        </Suspense>
      </div>
    </div>
  )
}

/** Sản phẩm cùng danh mục, trừ sản phẩm đang xem. */
function Related({ product }: { product: ProductDetail }) {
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
        <ProductHeading product={product} colorway={colorway} />
        <div className={GALLERY}>
          <ProductGallery key={colorway.styleCode} colorway={colorway} />
        </div>
        <div className="space-y-9 lg:col-start-2">
          <ColorwayPicker
            colorways={product.colorways}
            selected={colorway.styleCode}
            onSelect={selectColorway}
          />
          <SizeGrid sizes={colorway.sizes} selected={skuId} onSelect={setSkuId} />
          <div data-buy-bar="" className={BUY_BAR}>
            <div className="flex-1">
              {/* key: đổi size thì bỏ thông báo của size trước */}
              <AddToCart key={skuId ?? 'none'} skuId={skuId} />
            </div>
            <FavoriteButton slug={product.slug} productName={product.name} look="wide" />
          </div>
          <ProductInfo product={product} colorway={colorway} />
        </div>
      </article>
      <Related product={product} />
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
