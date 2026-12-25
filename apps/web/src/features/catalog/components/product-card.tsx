import { useState } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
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
export function ProductCard({
  card: base,
  priority,
  showSizeLink = false,
}: {
  card: ProductCardData
  priority?: boolean
  showSizeLink?: boolean
}) {
  const [selected, setSelected] = useState(base.styleCode)
  const variant = base.colorways.find(
    (c) => c.styleCode === selected && c.styleCode !== base.styleCode,
  )
  const card = variant ? { ...base, ...variant } : base
  const href = productDetailPath(card.productSlug, card.styleCode)
  const action = card.isSoldOut ? 'Xem màu khác' : 'Chọn size'

  return (
    <>
      <article
        className={`relative flex flex-col text-sm lg:text-base ${showSizeLink ? '' : 'h-full'}`}
      >
        <CardImage card={card} priority={priority} />
        <div className="flex flex-1 flex-col pt-3">
          <CardDetails card={card} href={href} />
          {card.colorways.length > 1 && (
            <Swatches card={card} selected={card.styleCode} onSelect={setSelected} />
          )}
        </div>
      </article>
      {showSizeLink && (
        <ButtonLink
          to={href}
          variant="secondary"
          className="mt-3 w-full"
          aria-label={action + ' ' + card.name}
        >
          {action}
        </ButtonLink>
      )}
    </>
  )
}

function CardDetails({ card, href }: { card: ProductCardData; href: string }) {
  const badges = card.badges.filter((badge) => badge !== 'SOLD_OUT')
  return (
    <>
      {badges.length > 0 && (
        <ul className="flex gap-2 font-medium text-accent">
          {badges.map((badge) => (
            <li key={badge}>{labelOf(BADGE_LABELS, badge)}</li>
          ))}
        </ul>
      )}
      <h3 className="font-medium">
        {/* Liên kết phủ cả thẻ để bấm đâu cũng mở được, nhưng chỉ một điểm dừng khi Tab */}
        <Link to={href} className="after:absolute after:inset-0">
          {card.name}
        </Link>
      </h3>
      <p className="text-sm text-neutral-500">
        {card.subtitle} · {card.colorwayName}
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
    </>
  )
}

interface SwatchesProps {
  card: ProductCardData
  selected: string
  onSelect: (styleCode: string) => void
}

function Swatches({ card, selected, onSelect }: SwatchesProps) {
  return (
    // Nổi trên liên kết phủ thẻ, để bấm ảnh nhỏ không mở trang chi tiết
    <ul
      aria-label={`Màu của ${card.name}`}
      className="relative z-10 mt-auto pt-2.5 flex flex-wrap gap-1.5 [&_button]:max-w-full"
    >
      {card.colorways.slice(0, 5).map((colorway) => (
        <li key={colorway.styleCode} className="w-11 max-w-[calc((100%_-_0.75rem)/3)]">
          <ToggleButton
            look="swatch"
            aria-label={`Xem màu ${colorway.colorwayName}`}
            pressed={colorway.styleCode === selected}
            onClick={() => onSelect(colorway.styleCode)}
          >
            {colorway.image && (
              <img
                src={colorway.image.url}
                alt=""
                loading="lazy"
                // Ảnh nhỏ xếp sau ảnh thẻ: mỗi thẻ một mẫu nên chúng không có sẵn trong cache
                fetchPriority="low"
                className="size-full object-cover"
              />
            )}
          </ToggleButton>
        </li>
      ))}
    </ul>
  )
}

interface CardImageProps {
  card: ProductCardData
  priority: boolean | undefined
}

function CardImage({ card, priority }: CardImageProps) {
  const { image } = card
  return (
    <div className="relative aspect-square overflow-hidden bg-neutral-100">
      {image && (
        <img
          src={image.url}
          alt={image.alt}
          // Thẻ đầu trang danh sách là phần tử LCP: không được tải trễ
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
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
