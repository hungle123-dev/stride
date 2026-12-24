import { describe, expect, it } from 'vitest'
import { ratingChange, shortName, starCounts } from '../../../src/modules/review/models/review.ts'
import { productRating } from '../../../src/shared/models/rating.ts'

const shown = (rating: number) => ({ rating, isHidden: false })
const hidden = (rating: number) => ({ rating, isHidden: true })

describe('ratingChange', () => {
  it('FR-REV-03: a new, edited or deleted visible review moves count and sum', () => {
    expect(ratingChange(null, shown(4))).toEqual({ count: 1, sum: 4 })
    expect(ratingChange(shown(4), shown(2))).toEqual({ count: 0, sum: -2 })
    expect(ratingChange(shown(5), null)).toEqual({ count: -1, sum: -5 })
  })

  it('BR-21: hidden reviews never count, so hiding and showing move both numbers', () => {
    expect(ratingChange(shown(4), hidden(4))).toEqual({ count: -1, sum: -4 })
    expect(ratingChange(hidden(3), shown(3))).toEqual({ count: 1, sum: 3 })
    expect(ratingChange(hidden(3), hidden(1))).toEqual({ count: 0, sum: 0 })
    expect(ratingChange(hidden(3), null)).toEqual({ count: 0, sum: 0 })
    expect(ratingChange(null, null)).toEqual({ count: 0, sum: 0 })
  })
})

describe('productRating, starCounts', () => {
  it('FR-REV-02: rounds the average to one decimal and lists all five levels', () => {
    expect(productRating(0, 0)).toBeNull()
    expect(productRating(9, 2)).toEqual({ average: 4.5, count: 2 })
    expect(productRating(14, 3)).toEqual({ average: 4.7, count: 3 })
    expect(starCounts([{ rating: 4, count: 2 }])).toEqual([
      { stars: 5, count: 0 },
      { stars: 4, count: 2 },
      { stars: 3, count: 0 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ])
  })
})

describe('shortName', () => {
  it('FR-REV-04: keeps the family name and the first letter of the given name', () => {
    expect(shortName('Nguyễn Văn An')).toBe('Nguyễn A.')
    expect(shortName('  trần   ánh ')).toBe('trần Á.')
    expect(shortName('Linh')).toBe('Linh')
    expect(shortName('   ')).toBe('Khách')
  })
})
