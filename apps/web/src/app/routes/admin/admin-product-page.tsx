import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Card } from '@/components/display/card.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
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
  const [params] = useSearchParams()
  const [selectedId, select] = useState<string>()
  const product = useAdminProduct(id)
  const { update } = useProductMutations()

  if (product.isPending) return <LoadingMessage what="sản phẩm" />
  // Tải lại nền lỗi thì giữ trang đang có; riêng mất hẳn (404) thì đổi
  if (isNotFound(product.error))
    return (
      <EmptyState icon="box" title="Không tìm thấy sản phẩm">
        <ButtonLink to="/admin/san-pham">Về danh sách sản phẩm</ButtonLink>
      </EmptyState>
    )
  if (product.isLoadingError) return <ErrorMessage what="sản phẩm" error={product.error} />
  const colors = product.data.colorways
  const current =
    colors.find((c) => c.id === selectedId) ??
    colors.find((c) => c.styleCode === params.get('mau')) ??
    colors[0]
  return (
    <section className="space-y-6">
      <title>{`${product.data.name} | Quản trị Stride`}</title>
      <ProductForm
        key={id}
        heading={<Heading product={product.data} />}
        actions={
          product.data.isActive &&
          current?.isActive && (
            <ButtonLink
              to={productDetailPath(product.data.slug, current.styleCode)}
              variant="secondary"
            >
              Xem trên cửa hàng
            </ButtonLink>
          )
        }
        aside={<StockSummary product={product.data} current={current} />}
        initial={product.data}
        submitLabel="Lưu thay đổi"
        onSave={(patch) => update.mutateAsync({ id, patch })}
      />
      <ColorwaySection product={product.data} current={current} onSelect={select} />
    </section>
  )
}

function Heading({ product }: { product: AdminProduct }) {
  return (
    <div>
      <BackLink to="/admin/san-pham" label="Sản phẩm" />
      <h1 className="text-2xl sm:text-3xl font-semibold">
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

function StockSummary({
  product,
  current,
}: {
  product: AdminProduct
  current: AdminProduct['colorways'][number] | undefined
}) {
  const stocks = product.colorways.flatMap((colorway) => colorway.skus).map((sku) => sku.stock)
  const soldOut = stocks.filter((stock) => stock === 0).length
  const low = stocks.filter((stock) => stock > 0 && stock <= DEFAULT_THRESHOLD).length
  return (
    <Card className="space-y-1 text-sm">
      <h2 className="mb-2 text-base font-semibold">Tóm tắt</h2>
      {current?.images[0] && (
        <figure className="pb-3">
          <img
            className="aspect-[4/3] w-full bg-neutral-100 object-contain"
            src={current.images[0].url}
            alt={current.images[0].alt}
          />
          <figcaption className="mt-2 break-words">
            {current.name} · {current.styleCode}
          </figcaption>
        </figure>
      )}
      <p>
        {product.colorways.length} phối màu · {stocks.length} size
      </p>
      <p>Tổng tồn: {stocks.reduce((sum, stock) => sum + stock, 0)}</p>
      {soldOut + low > 0 && (
        <p className="font-medium text-accent">
          {soldOut} size hết hàng, {low} size sắp hết
        </p>
      )}
    </Card>
  )
}
