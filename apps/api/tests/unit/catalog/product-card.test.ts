import { describe, expect, it } from 'vitest'
import {
  toProductCard,
  type ProductCardRow,
} from '../../../src/modules/catalog/models/product-card.ts'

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
  colorways: [
    {
      styleCode: 'SR2-002',
      image: null,
      colorwayName: 'Đỏ',
      price: 200_000,
      salePrice: 100_000,
      isSoldOut: true,
      releasedAt: '2026-12-21T00:00:00.000Z',
    },
  ],
  isSoldOut: false,
  ratingCount: 0,
  ratingSum: 0,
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
      colorways: [
        {
          styleCode: 'SR2-002',
          image: null,
          colorwayName: 'Đỏ',
          price: 200_000,
          salePrice: 100_000,
          discountPercent: 50,
          isSoldOut: true,
          badges: ['NEW', 'SALE', 'SOLD_OUT'],
        },
      ],
      badges: ['SALE'],
      isSoldOut: false,
      rating: null,
    })
  })

  it('FR-CAT-09: has no image when the colorway has none', () => {
    expect(toProductCard({ ...row, imageUrl: null, imageAlt: null }, now).image).toBeNull()
  })

  it('FR-CAT-09: has no image when either the URL or the alt text is missing', () => {
    expect(toProductCard({ ...row, imageAlt: null }, now).image).toBeNull()
    expect(toProductCard({ ...row, imageUrl: null }, now).image).toBeNull()
  })

  it.each([
    ['WOMEN', 'Nữ'],
    ['KIDS', 'Trẻ em'],
    ['UNISEX', 'Unisex'],
  ] as const)('FR-CAT-09: names the %s line in Vietnamese', (gender, label) => {
    expect(toProductCard({ ...row, gender }, now).subtitle).toBe(`Chạy bộ · ${label}`)
  })

  it('FR-REV-03: shows the kept rating rounded to one decimal, or null with no reviews', () => {
    expect(toProductCard({ ...row, ratingCount: 3, ratingSum: 13 }, now).rating).toEqual({
      average: 4.3,
      count: 3,
    })
    expect(toProductCard(row, now).rating).toBeNull()
  })
})
