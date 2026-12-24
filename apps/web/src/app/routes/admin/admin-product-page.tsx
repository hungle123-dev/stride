import { useParams } from 'react-router'
import { NotFoundPage } from '@/app/routes/not-found-page.tsx'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { CARD_CLASS } from '@/components/display/card-class.ts'
import { Tag } from '@/components/display/tag.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { BackLink } from '@/components/navigation/back-link.tsx'
import {
  ColorwaySection,
  DEFAULT_THRESHOLD,
  ProductForm,
  useAdminProduct,
  useProductMutations,
  type AdminProduct,
} from '@/features/admin/index.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { isNotFound } from '@/lib/api-client.ts'

/** `/admin/san-pham/:id`: sửa, ẩn hoặc hiện (WEB-14); phối màu, ảnh, size (WEB-15). */
export function AdminProductPage() {
  const { id = '' } = useParams()
  const product = useAdminProduct(id)
  const { update } = useProductMutations()

  if (product.isPending) return <LoadingMessage what="sản phẩm" />
  if (product.isError) {
    if (isNotFound(product.error)) return <NotFoundPage />
    return <ErrorMessage what="sản phẩm" error={product.error} />
  }
  return (
    <section className="space-y-6">
      <title>{`${product.data.name} | Quản trị Stride`}</title>
      <ProductForm
        heading={<Heading product={product.data} />}
        actions={
          product.data.isActive && (
            <ButtonLink to={productDetailPath(product.data.slug)} variant="secondary">
              Xem trên cửa hàng
            </ButtonLink>
          )
        }
        aside={<StockSummary product={product.data} />}
        initial={product.data}
        submitLabel="Lưu thay đổi"
        onSave={(patch) => update.mutateAsync({ id, patch })}
      />
      <ColorwaySection product={product.data} />
    </section>
  )
}

function Heading({ product }: { product: AdminProduct }) {
  return (
    <div>
      <BackLink to="/admin/san-pham" label="Sản phẩm" />
      <h1 className="text-3xl font-medium">
        {product.name}
        {!product.isActive && (
          <>
            {' '}
            <Tag tone="plain">Đang ẩn</Tag>
          </>
        )}
      </h1>
    </div>
  )
}

function StockSummary({ product }: { product: AdminProduct }) {
  const stocks = product.colorways.flatMap((colorway) => colorway.skus).map((sku) => sku.stock)
  const soldOut = stocks.filter((stock) => stock === 0).length
  const low = stocks.filter((stock) => stock > 0 && stock <= DEFAULT_THRESHOLD).length
  return (
    <section className={`${CARD_CLASS} space-y-1 text-sm`}>
      <h2 className="mb-2 text-base font-medium">Tóm tắt</h2>
      <p>
        {product.colorways.length} phối màu · {stocks.length} size
      </p>
      <p>Tổng tồn: {stocks.reduce((sum, stock) => sum + stock, 0)}</p>
      {soldOut + low > 0 && (
        <p className="font-medium text-accent">
          {soldOut} size hết hàng, {low} size sắp hết
        </p>
      )}
    </section>
  )
}
