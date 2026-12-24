import { discountPercent } from '../../../shared/models/pricing.ts'
import { productRating, type ProductRating } from '../../../shared/models/rating.ts'
import { colorwayBadges, type Badge } from './badges.ts'
import type { Gender } from './catalog.ts'

const GENDER_LABELS: Record<Gender, string> = {
  MEN: 'Nam',
  WOMEN: 'Nữ',
  KIDS: 'Trẻ em',
  UNISEX: 'Unisex',
}

/** Một phối màu đang bán của sản phẩm, cho dãy ảnh nhỏ dưới thẻ. */
interface CardColorwayRow {
  colorwayName: string
  price: number
  salePrice: number | null
  isSoldOut: boolean
  // PostgreSQL trả ngày trong json_agg dưới dạng chuỗi.
  releasedAt: string
  styleCode: string
  image: { url: string; alt: string } | null
}

export interface CardColorway extends Omit<CardColorwayRow, 'releasedAt'> {
  discountPercent: number | null
  badges: Badge[]
}

/** Một dòng đọc từ database cho thẻ sản phẩm (mỗi thẻ là một Colorway). */
export interface ProductCardRow {
  productSlug: string
  styleCode: string
  name: string
  colorwayName: string
  categoryName: string
  gender: Gender
  price: number
  salePrice: number | null
  releasedAt: Date
  imageUrl: string | null
  imageAlt: string | null
  colorwayCount: number
  colorways: CardColorwayRow[]
  isSoldOut: boolean
  ratingCount: number
  ratingSum: number
}

export interface ProductCard {
  productSlug: string
  styleCode: string
  name: string
  colorwayName: string
  subtitle: string
  image: { url: string; alt: string } | null
  price: number
  salePrice: number | null
  discountPercent: number | null
  colorwayCount: number
  colorways: CardColorway[]
  badges: Badge[]
  isSoldOut: boolean
  /** FR-REV-03: điểm giữ sẵn trên sản phẩm, không tính lại mỗi lần mở trang. */
  rating: ProductRating | null
}

/** Dựng thẻ sản phẩm (05-api mục 4.2, FR-CAT-09). `now` truyền vào để nhãn "Mới" test được. */
export function toProductCard(row: ProductCardRow, now: Date): ProductCard {
  return {
    productSlug: row.productSlug,
    styleCode: row.styleCode,
    name: row.name,
    colorwayName: row.colorwayName,
    subtitle: `${row.categoryName} · ${GENDER_LABELS[row.gender]}`,
    image:
      row.imageUrl === null || row.imageAlt === null
        ? null
        : { url: row.imageUrl, alt: row.imageAlt },
    price: row.price,
    salePrice: row.salePrice,
    discountPercent: discountPercent(row),
    colorwayCount: row.colorwayCount,
    colorways: row.colorways.map(({ releasedAt, ...variant }) => ({
      ...variant,
      discountPercent: discountPercent(variant),
      badges: colorwayBadges(
        {
          releasedAt: new Date(releasedAt),
          salePrice: variant.salePrice,
          soldOut: variant.isSoldOut,
        },
        now,
      ),
    })),
    badges: colorwayBadges({ ...row, soldOut: row.isSoldOut }, now),
    isSoldOut: row.isSoldOut,
    rating: productRating(row.ratingSum, row.ratingCount),
  }
}
