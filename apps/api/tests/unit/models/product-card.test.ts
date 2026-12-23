import { describe, expect, it } from 'vitest'
import { toProductCard, type ProductCardRow } from '../../../src/models/product-card.ts'

const row: ProductCardRow = {
  productSlug: 'stride-pace-runner-2-men',
  styleCode: 'SR2-001',
  name: 'Stride Pace Runner 2',
  colorwayName: 'Đen/Trắng',
  categoryName: 'Chạy bộ',
  gender: 'MEN',
  price: 3_290_000,
  salePrice: 2_632_000,
  releasedAt: new Date('2026-10-01T00:00:00.000Z'),
  imageUrl: 'https://example.test/1.png',
  imageAlt: 'Giày màu đen',
  colorwayCount: 3,
  isSoldOut: false,
}
const now = new Date('2026-12-22T00:00:00.000Z')

describe('toProductCard', () => {
  it('FR-CAT-09: builds the card with discount and badges', () => {
    expect(toProductCard(row, now)).toEqual({
      productSlug: 'stride-pace-runner-2-men',
      styleCode: 'SR2-001',
      name: 'Stride Pace Runner 2',
      colorwayName: 'Đen/Trắng',
      subtitle: 'Chạy bộ · Nam',
      image: { url: 'https://example.test/1.png', alt: 'Giày màu đen' },
      price: 3_290_000,
      salePrice: 2_632_000,
      discountPercent: 20,
      colorwayCount: 3,
      badges: ['SALE'],
      isSoldOut: false,
    })
  })

  it('FR-CAT-09: has no image when the colorway has none', () => {
    expect(toProductCard({ ...row, imageUrl: null, imageAlt: null }, now).image).toBeNull()
  })
})
