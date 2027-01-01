import { describe, expect, it } from 'vitest'
import { parseSearch } from '../../../src/modules/catalog/models/search-query.ts'

const words = (q: string) => parseSearch(q).words.join(' ')

describe('parseSearch', () => {
  it.each([
    ['Giày CHẠY bộ', 'giay chay bo'],
    ['Đen/Trắng', 'den trang'],
    ['quần đùi nam', 'quan short'],
    ['quan dui', 'quan short'],
    ['giày sneaker', 'giay'],
    ['giày màu đen', 'giay den'],
    ['giày cho nam', 'giay'],
    ['saf-001', 'saf-001'],
  ])('FR-CAT-06: reads "%s" as "%s"', (q, expected) => {
    expect(words(q)).toBe(expected)
  })

  it('FR-CAT-06: tells "ba lô" from "ba lỗ" by the accent, or by the words around it', () => {
    expect(words('ba lô')).toBe('balo')
    expect(words('ba lo')).toBe('balo')
    expect(words('áo ba lỗ')).toBe('ao ba lo')
    expect(words('ao ba lo')).toBe('ao ba lo')
    expect(words('ba lỗ')).toBe('ba lo')
  })

  it.each([
    ['giày nam size 42', 'giay', ['42']],
    ['giày cỡ 42,5', 'giay', ['42.5']],
    ['áo size xl', 'ao', ['XL']],
    ['pace runner 2', 'pace runner 2', []],
    ['giày size', 'giay', []],
    ['giày cổ cao', 'giay co cao', []],
  ])('FR-CAT-06: finds the size in "%s" only after a size word', (q, expected, sizes) => {
    expect(words(q)).toBe(expected)
    expect(parseSearch(q).sizes).toEqual(sizes)
  })

  it('FR-CAT-06: reads a group of several words as its category', () => {
    expect(parseSearch('quần áo nữ')).toEqual({
      words: [],
      sizes: [],
      categories: ['quan-ao'],
      genders: ['WOMEN'],
      price: {},
    })
    expect(parseSearch('phu kien').categories).toEqual(['phu-kien'])
  })

  it.each([
    ['áo nữ', ['WOMEN']],
    ['ao nam', ['MEN']],
    ['giày cho bé', ['KIDS']],
    ['áo trẻ em', ['KIDS']],
    ['áo nam nữ', ['MEN', 'WOMEN']],
    // "năm" không phải "nam"
    ['áo năm', []],
  ])('FR-CAT-06: finds the gender in "%s"', (q, genders) => {
    expect(parseSearch(q).genders).toEqual(genders)
  })

  it.each([
    ['áo dưới 500k', { max: 500_000 }],
    ['ao duoi 500 nghin', { max: 500_000 }],
    ['áo không quá 1.500.000đ', { max: 1_500_000 }],
    ['áo dưới 1 triệu 5', { max: 1_500_000 }],
    ['áo dưới 1tr5', { max: 1_500_000 }],
    ['áo dưới 2 triệu rưỡi', { max: 2_500_000 }],
    ['áo dưới 1,5 triệu', { max: 1_500_000 }],
    ['áo trên 2tr', { min: 2_000_000 }],
    ['áo từ 3 triệu đến 4 triệu', { min: 3_000_000, max: 4_000_000 }],
    ['áo từ 3 đến 4 triệu', { min: 3_000_000, max: 4_000_000 }],
    ['áo 500k - 1tr', { min: 500_000, max: 1_000_000 }],
    ['áo tầm 2 triệu', { min: 1_600_000, max: 2_400_000 }],
    ['áo giá 500k', { min: 400_000, max: 600_000 }],
  ])('FR-CAT-06: BR-02 finds the price in "%s"', (q, price) => {
    expect(parseSearch(q)).toMatchObject({ words: ['ao'], price })
  })

  it.each(['pace runner 2', 'giày chạy 10k', 'run 5"', 'retro 86', 'saf-001', 'tạ 5kg', 'tủ 3'])(
    'FR-CAT-06: reads no price in "%s"',
    (q) => {
      expect(parseSearch(q).price).toEqual({})
    },
  )

  it('FR-CAT-06: price, size and gender can come together', () => {
    expect(parseSearch('giày nam size 42 dưới 3tr')).toEqual({
      words: ['giay'],
      sizes: ['42'],
      categories: [],
      genders: ['MEN'],
      price: { max: 3_000_000 },
    })
    expect(parseSearch('dưới 300k')).toMatchObject({ words: [], price: { max: 300_000 } })
  })

  it('FR-CAT-06: searches for a filler word when it is all there is', () => {
    expect(words('màu')).toBe('mau')
    expect(words('//')).toBe('')
  })
})
