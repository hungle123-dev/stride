import { Link } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { productDetailPath } from '@/features/catalog/index.ts'
import { countdown, useDrops, useServerNow, type Drop } from '@/features/drops/index.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** `/mo-ban`: các đợt mở bán sắp tới và đang mở (FR-DROP-04). Mua ở trang sản phẩm. */
export function DropsPage() {
  const drops = useDrops()
  return (
    <section className="space-y-6">
      <title>Mở bán giới hạn | Stride</title>
      <PageHeading title="Mở bán giới hạn" subtitle="Số lượng ít, mỗi tài khoản một sản phẩm." />
      {drops.isPending ? (
        <LoadingMessage />
      ) : drops.isLoadingError ? (
        <ErrorMessage what="đợt mở bán" error={drops.error} />
      ) : drops.data.data.length === 0 ? (
        <EmptyState icon="box" title="Chưa có đợt mở bán nào" />
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {drops.data.data.map((drop) => (
            <DropCard
              key={drop.id}
              drop={drop}
              serverNow={drops.data.now}
              receivedAt={drops.dataUpdatedAt}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function DropCard(props: { drop: Drop; serverNow: string; receivedAt: number }) {
  const { drop } = props
  const opensIn = Date.parse(drop.opensAt) - useServerNow(props.serverNow, props.receivedAt)
  const { image, styleCode, name, price, salePrice } = drop.colorway
  const soldOut = !drop.sizes.some((size) => size.available)
  return (
    <li>
      <Link to={productDetailPath(drop.product.slug, styleCode)} className="block space-y-2">
        {image ? (
          <img src={image.url} alt={image.alt} className="aspect-square w-full object-cover" />
        ) : (
          <div aria-hidden="true" className="aspect-square bg-neutral-100" />
        )}
        <p className="font-semibold">{drop.product.name}</p>
        <p className="text-sm text-neutral-500">{name}</p>
        <p className="font-medium">{formatVnd(salePrice ?? price)}</p>
        <p className="text-sm font-medium text-accent">
          {opensIn > 0
            ? `Mở bán sau ${countdown(opensIn)}`
            : soldOut
              ? 'Tạm hết'
              : `Đang mở tới ${formatDateTime(drop.endsAt)}`}
        </p>
      </Link>
    </li>
  )
}
