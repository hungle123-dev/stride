import { describe, expect, it } from 'vitest'
import { CATEGORY_TREE } from '@/testing/mocks/fake-api.ts'
import { listingTitle } from './listing-title.ts'

const title = (query: string) => listingTitle(new URLSearchParams(query), CATEGORY_TREE)

describe('listing title', () => {
  it.each([
    ['', 'Sản phẩm'],
    ['sort=newest', 'Hàng mới về'],
    ['onSale=true', 'Hàng giảm giá'],
    ['gender=MEN', 'Hàng nam'],
    ['gender=MEN,WOMEN', 'Sản phẩm'],
    ['gender=MEN&category=giay', 'Giày nam'],
    ['category=khong-co', 'Sản phẩm'],
    ['q=ao&gender=MEN', 'Kết quả cho "ao"'],
  ])('UI-04: names the page after the filters (%s)', (query, expected) => {
    expect(title(query).title).toBe(expected)
  })

  it('UI-04: links back to the gender and the parent category', () => {
    expect(title('gender=MEN&category=giay-bong-ro').crumbs).toEqual([
      { label: 'Nam', to: '/san-pham?gender=MEN' },
      { label: 'Giày', to: '/san-pham?gender=MEN&category=giay' },
    ])
  })
})
