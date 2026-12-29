import { useQueryClient } from '@tanstack/react-query'
import { lazy, useState, type ComponentProps } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { StickyBar } from '@/components/display/sticky-bar.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { Breadcrumb } from '@/components/navigation/breadcrumb.tsx'
import { AddToCart } from '@/features/cart/index.ts'
import {
  ColorwayPicker,
  IMAGE_BOX,
  ProductGallery,
  productKeys,
  productListPath,
  ProductRail,
  SizeGrid,
  useProduct,
  type Colorway,
  type ProductDetail,
} from '@/features/catalog/index.ts'
import { DropBuy, useDrops } from '@/features/drops/index.ts'
import { StockAlert } from '@/features/favorites/index.ts'
import { isNotFound } from '@/lib/api-client.ts'
import { ProductHeading } from './product-heading.tsx'
import { ProductInfo } from './product-info.tsx'

// Slug sai là chuyện hiếm: tải riêng, không tính vào JS tải ngay (WEB-13)
const NotFoundPage = lazy(async () => ({
  default: (await import('@/app/routes/not-found-page.tsx')).NotFoundPage,
}))

// Màn rộng: ảnh bên trái, cột mua bên phải (mock Studio). Màn hẹp: tên và giá, ảnh, rồi phần mua.
// Khung chờ dùng cùng lưới để tải xong không nhảy
const LAYOUT =
  'mx-auto grid grid-cols-1 max-w-[1850px] items-start gap-x-18 gap-y-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:px-[calc(4vw-3rem)]'
const GALLERY = 'max-lg:order-first min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1'

/** Trang chi tiết (WEB-03): `/san-pham/{slug}?mau={styleCode}`. */
export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const product = useProduct(slug)
  // Chỉ hỏi đợt mở bán khi có; chờ ở khung tải để nút giỏ không chớp rồi đổi thành mua ngay
  const drops = useDrops(product.data?.colorways.some((colorway) => colorway.hasDrop) ?? false)

  if (product.isPending || drops.isLoading) return <DetailSkeleton />
  // Tải lại nền lỗi thì giữ trang đang có; riêng mất hẳn (404) thì đổi
  if (isNotFound(product.error)) return <NotFoundPage />
  if (product.isLoadingError) return <ErrorMessage what="sản phẩm" error={product.error} />
  // key: sang sản phẩm khác thì dựng lại, không giữ size hay chữ đánh giá của sản phẩm trước
  return (
    <ProductView
      key={product.data.slug}
      product={product.data}
      drops={drops.data}
      receivedAt={drops.dataUpdatedAt}
    />
  )
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" className={LAYOUT}>
      <p className="sr-only">Đang tải sản phẩm…</p>
      {/* Giữ chỗ cho breadcrumb, để ảnh và tên không nhảy xuống khi tải xong */}
      <div aria-hidden="true" className="-mb-1 h-5 max-md:h-11 lg:col-span-2" />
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

type DropList = ReturnType<typeof useDrops>['data']

interface ProductViewProps {
  product: ProductDetail
  drops: DropList
  receivedAt: number
}

function ProductView({ product, drops, receivedAt }: ProductViewProps) {
  const [params, setParams] = useSearchParams()
  const [skuId, setSkuId] = useState<string | null>(null)
  // `mau` lạ hoặc thiếu thì lấy phối màu đầu tiên; API bảo đảm luôn có ít nhất một
  const colorway =
    product.colorways.find((c) => c.styleCode === params.get('mau')) ?? product.colorways[0]
  if (colorway === undefined) return null

  const available = availableSizes(colorway)
  const selected = available.find((size) => size.skuId === skuId)?.skuId ?? null
  const selectColorway = (styleCode: string) => {
    const size = colorway.sizes.find((s) => s.skuId === skuId)?.size
    const next = product.colorways.find((c) => c.styleCode === styleCode)
    setSkuId(
      next?.sizes.find((s) => s.size === size && s.stockStatus !== 'OUT_OF_STOCK')?.skuId ?? null,
    )
    // replace: đổi phối màu không thêm mục lịch sử, Back vẫn về trang danh sách
    setParams({ mau: styleCode }, { replace: true, preventScrollReset: true })
  }

  return (
    <>
      <Breadcrumb
        items={[
          { label: 'Trang chủ', to: '/' },
          { label: 'Sản phẩm', to: productListPath() },
          { label: product.name },
        ]}
        className="mb-5 text-sm lg:px-[calc(4vw-3rem)]"
      />
      <article className={LAYOUT}>
        <title>{`${product.name} | Stride`}</title>
        <div className="lg:col-start-2">
          <ProductHeading product={product} colorway={colorway} />
        </div>
        <div className={GALLERY}>
          <ProductGallery key={colorway.styleCode} colorway={colorway} />
        </div>
        <div className="space-y-5 lg:col-start-2">
          <ColorwayPicker
            colorways={product.colorways}
            selected={colorway.styleCode}
            onSelect={selectColorway}
          />
          <BuyArea
            colorway={colorway}
            selected={selected}
            onSelect={setSkuId}
            drops={drops}
            receivedAt={receivedAt}
          />
          <ProductInfo product={product} colorway={colorway} />
        </div>
      </article>
      <Related product={product} />
    </>
  )
}

/** Chọn size, và đăng ký báo cho những size đã hết. */
function SizeSection({ sizes, selected, onSelect }: ComponentProps<typeof SizeGrid>) {
  const queryClient = useQueryClient()
  const reload = () => void queryClient.invalidateQueries({ queryKey: productKeys.all })
  return (
    <div className="space-y-4 border-t border-neutral-200 pt-5">
      <SizeGrid sizes={sizes} selected={selected} onSelect={onSelect} />
      <StockAlert
        sizes={sizes.filter((size) => size.stockStatus === 'OUT_OF_STOCK')}
        onRestocked={reload}
      />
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

const availableSizes = ({ sizes }: Colorway) =>
  sizes.filter((s) => s.stockStatus !== 'OUT_OF_STOCK')

interface BuyAreaProps {
  colorway: Colorway
  selected: string | null
  onSelect: (skuId: string) => void
  drops: DropList
  receivedAt: number
}

/** Phối màu có đợt mở bán thì không mua qua giỏ (FR-DROP-02): khung mua ngay thay chỗ. */
function BuyArea({ colorway, selected, onSelect, drops, receivedAt }: BuyAreaProps) {
  const drop = drops?.data.find((d) => d.colorway.styleCode === colorway.styleCode)
  if (drop && drops)
    return <DropBuy key={drop.id} drop={drop} list={drops} receivedAt={receivedAt} />
  return (
    <>
      <SizeSection sizes={colorway.sizes} selected={selected} onSelect={onSelect} />
      <StickyBar>
        {/* key: đổi size thì bỏ thông báo của size trước */}
        <AddToCart
          key={selected ?? colorway.styleCode}
          skuId={selected}
          soldOut={!availableSizes(colorway).length}
        />
      </StickyBar>
    </>
  )
}
