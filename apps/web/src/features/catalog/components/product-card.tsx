import { useState } from 'react'
import { Link } from 'react-router'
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
export function ProductCard({ card, priority }: { card: ProductCardData; priority?: boolean }) {
  // Phối màu đang xem trên thẻ: đổi ảnh nhỏ thì ảnh lớn và liên kết đổi theo
  const [styleCode, setStyleCode] = useState(card.styleCode)
  const other = card.colorways.find(
    (c) => c.styleCode === styleCode && c.styleCode !== card.styleCode,
  )
  const badges = card.badges.filter((badge) => badge !== 'SOLD_OUT')
  return (
    <article className="relative text-sm lg:text-base">
      <CardImage card={card} image={other ? other.image : card.image} priority={priority} />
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
            to={productDetailPath(card.productSlug, styleCode)}
            className="after:absolute after:inset-0"
          >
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
        {card.colorways.length > 1 && (
          <Swatches card={card} selected={styleCode} onSelect={setStyleCode} />
        )}
      </div>
    </article>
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
    <ul aria-label={`Màu của ${card.name}`} className="relative z-10 mt-2.5 flex gap-1.5">
      {card.colorways.slice(0, 5).map((colorway, index) => (
        <li key={colorway.styleCode}>
          <ToggleButton
            look="swatch"
            aria-label={`Xem màu ${index + 1}`}
            pressed={colorway.styleCode === selected}
            onClick={() => onSelect(colorway.styleCode)}
          >
            {colorway.image && (
              <img
                src={colorway.image.url}
                alt=""
                loading="lazy"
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
  image: ProductCardData['image']
  priority: boolean | undefined
}

function CardImage({ card, image, priority }: CardImageProps) {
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
