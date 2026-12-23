import { describe, expect, it } from 'vitest'
import { ratingChange } from '../../../src/models/review.ts'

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
