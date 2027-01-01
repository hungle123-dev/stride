import { describe, expect, it } from 'vitest'
import { parseSearch } from '../../../src/modules/catalog/models/search-query.ts'

const words = (q: string) => parseSearch(q).words.join(' ')

describe('parseSearch', () => {
  it.each([
    ['Giày CHẠY bộ', 'giay chay bo'],
    ['Đen/Trắng', 'den trang'],
    ['quần đùi nam', 'quan short nam'],
    ['quan dui', 'quan short'],
    ['giày sneaker', 'giay'],
    ['giày màu đen', 'giay den'],
    ['giày cho nam', 'giay nam'],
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
    ['giày nam size 42', 'giay nam', ['42']],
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
    expect(parseSearch('quần áo nữ')).toEqual({ words: ['nu'], sizes: [], categories: ['quan-ao'] })
    expect(parseSearch('phu kien').categories).toEqual(['phu-kien'])
  })

  it('FR-CAT-06: searches for a filler word when it is all there is', () => {
    expect(words('màu')).toBe('mau')
    expect(words('//')).toBe('')
  })
})
