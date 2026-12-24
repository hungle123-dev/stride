import { describe, expect, it } from 'vitest'
import { SIZE_PATTERN, sizeOrder } from '../../../src/modules/catalog/models/size.ts'

describe('sizeOrder', () => {
  it('FR-ADM-02: orders shoe sizes by number and apparel sizes small to large', () => {
    const sizes = ['42', 'L', '40.5', 'ONE_SIZE', 'S', '40', 'XXL']
    expect(sizes.toSorted((a, b) => sizeOrder(a) - sizeOrder(b))).toEqual([
      'ONE_SIZE',
      'S',
      'L',
      'XXL',
      '40',
      '40.5',
      '42',
    ])
  })
})

describe('SIZE_PATTERN', () => {
  it.each(['42', '42.5', '28', 'XS', 'XXL', 'ONE_SIZE'])('FR-ADM-02: accepts %s', (size) => {
    expect(SIZE_PATTERN.test(size)).toBe(true)
  })

  it.each(['42,5', '42.3', '7', '100', 'XXXL', 'm', ''])('FR-ADM-02: rejects %s', (size) => {
    expect(SIZE_PATTERN.test(size)).toBe(false)
  })
})
