import { describe, expect, it } from 'vitest'
import { productListQuerySchema } from '../../../src/modules/catalog/http/product.schema.ts'
import { parseInput } from '../../../src/shared/http/validate.ts'
import { AppError } from '../../../src/shared/infra/app-error.ts'

const parse = (query: Record<string, unknown>) => parseInput(productListQuerySchema, query)

function errorOf(query: Record<string, unknown>): AppError {
  try {
    parse(query)
  } catch (error) {
    if (error instanceof AppError) return error
  }
  throw new Error('expected an AppError')
}

describe('product list query', () => {
  it('FR-CAT-05: defaults to page 1 and 24 items', () => {
    expect(parse({})).toMatchObject({ page: 1, limit: 24, sort: 'featured', gender: [], size: [] })
  })

  it('FR-CAT-05: rejects limit=100 with VALIDATION_ERROR', () => {
    const error = errorOf({ limit: '100' })
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', status: 400 })
    expect(error.errors).toEqual([{ path: 'limit', message: expect.any(String) }])
  })

  it('FR-CAT-03: accepts comma separated and repeated values', () => {
    expect(parse({ color: 'BLACK,WHITE' }).color).toEqual(['BLACK', 'WHITE'])
    expect(parse({ color: ['BLACK', 'RED,BLUE'] }).color).toEqual(['BLACK', 'RED', 'BLUE'])
  })

  it('FR-CAT-04: accepts shoe, apparel and one-size sizes', () => {
    expect(parse({ size: '42,42.5,XL,ONE_SIZE' }).size).toEqual(['42', '42.5', 'XL', 'ONE_SIZE'])
  })

  it('FR-CAT-06: normalizes the search term and checks its length', () => {
    expect(parse({ q: '  giay   chay ' }).q).toBe('giay chay')
    expect(errorOf({ q: ' a ' }).errors).toContainEqual({ path: 'q', message: expect.any(String) })
    expect(errorOf({ q: 'x'.repeat(101) }).errors).toContainEqual({
      path: 'q',
      message: expect.any(String),
    })
  })

  it('FR-CAT-05: accepts the four sorts', () => {
    for (const sort of ['featured', 'newest', 'price_asc', 'price_desc']) {
      expect(parse({ sort }).sort).toBe(sort)
    }
  })

  it('FR-CAT-03: parses prices and onSale', () => {
    expect(parse({ minPrice: '100000', maxPrice: '2000000', onSale: 'true' })).toMatchObject({
      minPrice: 100_000,
      maxPrice: 2_000_000,
      onSale: true,
    })
  })

  it.each([
    [{ gender: 'MAN' }, 'gender.0'],
    [{ minPrice: '' }, 'minPrice'],
    [{ minPrice: '1.5' }, 'minPrice'],
    [{ minPrice: '500', maxPrice: '100' }, 'minPrice'],
    [{ category: 'Giày' }, 'category.0'],
    [{ page: '0' }, 'page'],
    [{ sort: 'cheapest' }, 'sort'],
    [{ size: '42;DROP' }, 'size.0'],
    [{ foo: '1' }, 'foo'],
  ])('FR-CAT-03: rejects %o at %s', (query, path) => {
    expect(errorOf(query).errors).toContainEqual({ path, message: expect.any(String) })
  })
})
