import { describe, expect, it } from 'vitest'
import { productListPath } from './catalog-links.ts'

describe('productListPath', () => {
  it('builds the listing URL and skips empty values', () => {
    expect(productListPath()).toBe('/san-pham')
    expect(productListPath({ gender: 'MEN', category: 'giay', sport: undefined, q: '' })).toBe(
      '/san-pham?gender=MEN&category=giay',
    )
  })
})
