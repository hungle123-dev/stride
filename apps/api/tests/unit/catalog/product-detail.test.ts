import { describe, expect, it } from 'vitest'
import type { CategoryRow } from '../../../src/modules/catalog/models/category-tree.ts'
import {
  categoryPath,
  toProductDetail,
  type ProductDetailRow,
} from '../../../src/modules/catalog/models/product-detail.ts'

const categories: CategoryRow[] = [
  { id: 'root', parentId: null, name: 'Giày', slug: 'giay', position: 0 },
  { id: 'leaf', parentId: 'root', name: 'Chạy bộ', slug: 'giay-chay-bo', position: 0 },
]

const row: ProductDetailRow = {
  slug: 'stride-pace-men',
  name: 'Stride Pace',
  description: 'Giày chạy hằng ngày',
  gender: 'MEN',
  attributes: { shoeHeight: 'LOW' },
  categoryId: 'leaf',
  sports: [{ name: 'Chạy bộ', slug: 'chay-bo' }],
  colorways: [
    {
      styleCode: 'SP-001',
      name: 'Đen',
      colors: ['BLACK'],
      price: 2_000_000,
      salePrice: 1_500_000,
      releasedAt: new Date('2026-01-01T00:00:00.000Z'),
      drops: [],
      images: [{ url: 'https://x.test/1.png', alt: 'Ảnh' }],
      skus: [
        { id: 's1', size: '41', stock: 0 },
        { id: 's2', size: '42', stock: 2 },
        { id: 's3', size: '43', stock: 10 },
      ],
    },
    {
      styleCode: 'SP-002',
      name: 'Trắng',
      colors: ['WHITE'],
      price: 2_000_000,
      salePrice: null,
      releasedAt: new Date('2026-01-01T00:00:00.000Z'),
      drops: [],
      images: [],
      skus: [{ id: 's4', size: '42', stock: 0 }],
    },
  ],
}
const now = new Date('2026-12-22T00:00:00.000Z')

describe('categoryPath', () => {
  it('FR-CAT-07: walks from the root to the category', () => {
    expect(categoryPath(categories, 'leaf').map((c) => c.slug)).toEqual(['giay', 'giay-chay-bo'])
  })

  it('FR-CAT-07: stops on a cycle and on an unknown id', () => {
    const cycle: CategoryRow[] = [
      { id: 'a', parentId: 'b', name: 'A', slug: 'a', position: 0 },
      { id: 'b', parentId: 'a', name: 'B', slug: 'b', position: 0 },
    ]
    expect(categoryPath(cycle, 'a').map((c) => c.id)).toEqual(['b', 'a'])
    expect(categoryPath(categories, 'missing')).toEqual([])
  })
})

describe('toProductDetail', () => {
  const detail = toProductDetail(row, categoryPath(categories, 'leaf'), now)

  it('FR-CAT-07: maps every size to a stock status', () => {
    expect(detail.colorways[0]?.sizes).toEqual([
      { skuId: 's1', size: '41', stockStatus: 'OUT_OF_STOCK' },
      { skuId: 's2', size: '42', stockStatus: 'LOW_STOCK' },
      { skuId: 's3', size: '43', stockStatus: 'IN_STOCK' },
    ])
  })

  it('FR-CAT-08: never exposes the stock count', () => {
    expect(JSON.stringify(detail)).not.toMatch(/"stock"/)
  })

  it('FR-CAT-09: computes discount, badges and sold out per colorway', () => {
    expect(detail.colorways[0]).toMatchObject({
      discountPercent: 25,
      badges: ['SALE'],
      isSoldOut: false,
    })
    expect(detail.colorways[1]).toMatchObject({
      discountPercent: null,
      badges: ['SOLD_OUT'],
      isSoldOut: true,
    })
    expect(detail.categoryPath).toEqual([
      { name: 'Giày', slug: 'giay' },
      { name: 'Chạy bộ', slug: 'giay-chay-bo' },
    ])
  })
})
