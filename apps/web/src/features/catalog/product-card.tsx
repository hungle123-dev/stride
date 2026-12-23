import { Link } from 'react-router'
import { BADGE_LABELS, labelOf } from '../../shared/labels.ts'
import { Price } from '../../shared/ui/price.tsx'
import { RatingSummary } from '../../shared/ui/rating.tsx'
import { FavoriteButton } from '../favorites/index.ts'
import { productDetailPath } from './catalog-links.ts'
import type { ProductCard as ProductCardData } from './products-api.ts'

export function ProductCard({ card }: { card: ProductCardData }) {
  return (
    <article className="group relative flex flex-col gap-2">
      <div className="relative aspect-square overflow-hidden bg-neutral-100">
        {card.image && (
          <img
            src={card.image.url}
            alt={card.image.alt}
            loading="lazy"
            className={`size-full object-cover ${card.isSoldOut ? 'opacity-50' : ''}`}
          />
        )}
        {/* Nổi trên liên kết phủ thẻ, để bấm tim không mở trang chi tiết */}
        <div className="absolute right-2 top-2 z-10">
          <FavoriteButton slug={card.productSlug} productName={card.name} />
        </div>
        {card.badges.length > 0 && (
          <ul className="absolute left-2 top-2 flex gap-1 text-xs font-semibold">
            {card.badges.map((badge) => (
              <li key={badge} className="bg-white px-2 py-1">
                {labelOf(BADGE_LABELS, badge)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <h3 className="font-medium">
        {/* Liên kết phủ cả thẻ để bấm đâu cũng mở được, nhưng chỉ một điểm dừng khi Tab */}
        <Link
          to={productDetailPath(card.productSlug, card.styleCode)}
          className="after:absolute after:inset-0"
        >
          {card.name}
        </Link>
      </h3>
      <p className="text-sm text-neutral-600">{card.subtitle}</p>
      <p className="text-sm text-neutral-600">
        {card.colorwayName}
        {card.colorwayCount > 1 && <> · {card.colorwayCount} màu</>}
      </p>
      <Price price={card.price} salePrice={card.salePrice} discountPercent={card.discountPercent} />
      {card.rating && (
        <p className="text-sm text-neutral-600">
          <RatingSummary average={card.rating.average} count={card.rating.count} />
        </p>
      )}
    </article>
  )
}
