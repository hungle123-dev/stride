import { Link } from 'react-router'
import { Price } from '@/components/display/price.tsx'
import { RatingSummary } from '@/components/display/rating-summary.tsx'
import { productDetailPath } from '@/features/catalog/utils/catalog-links.ts'
import { FavoriteButton } from '@/features/favorites/index.ts'
import type { ProductCardData } from '@/types/api.ts'
import { BADGE_LABELS, labelOf } from '@/utils/labels.ts'

/**
 * Thẻ sản phẩm (FR-CAT-09): ảnh vuông trên nền xám, chữ dưới ảnh. Hết hàng thì ghi trên ảnh, nên
 * nhãn chữ chỉ còn "Mới", "Sale". Chữ 14 px ở màn hẹp, 16 px từ `lg`.
 */
export function ProductCard({ card }: { card: ProductCardData }) {
  const badges = card.badges.filter((badge) => badge !== 'SOLD_OUT')
  return (
    <article className="relative text-sm lg:text-base">
      <CardImage card={card} />
      <div className="pt-3">
        {badges.length > 0 && (
          <ul className="flex gap-2 font-medium text-accent">
            {badges.map((badge) => (
              <li key={badge}>{labelOf(BADGE_LABELS, badge)}</li>
            ))}
          </ul>
        )}
        <h3 className="font-medium">
          {/* Liên kết phủ cả thẻ để bấm đâu cũng mở được, nhưng chỉ một điểm dừng khi Tab */}
          <Link
            to={productDetailPath(card.productSlug, card.styleCode)}
            className="after:absolute after:inset-0"
          >
            {card.name}
          </Link>
        </h3>
        <p className="text-neutral-500">{card.subtitle}</p>
        <p className="text-neutral-500">
          {card.colorwayName}
          {card.colorwayCount > 1 && <> · {card.colorwayCount} màu</>}
        </p>
        <div className="pt-2">
          <Price
            price={card.price}
            salePrice={card.salePrice}
            discountPercent={card.discountPercent}
          />
        </div>
        {card.rating && (
          <p className="pt-1 text-xs text-neutral-500">
            <RatingSummary average={card.rating.average} count={card.rating.count} />
          </p>
        )}
      </div>
    </article>
  )
}

function CardImage({ card }: { card: ProductCardData }) {
  return (
    <div className="relative aspect-square overflow-hidden bg-neutral-100">
      {card.image && (
        <img
          src={card.image.url}
          alt={card.image.alt}
          loading="lazy"
          className={`size-full object-cover ${card.isSoldOut ? 'opacity-50' : ''}`}
        />
      )}
      {card.isSoldOut && (
        <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-medium">
          Hết hàng
        </span>
      )}
      {/* Nổi trên liên kết phủ thẻ, để bấm tim không mở trang chi tiết */}
      <div className="absolute top-2 right-2 z-10">
        <FavoriteButton slug={card.productSlug} productName={card.name} />
      </div>
    </div>
  )
}
