import { describe, expect, it } from 'vitest'
import type { CategoryRow } from '../../../src/modules/catalog/models/category-tree.ts'
import { rollUpCategoryCounts } from '../../../src/modules/catalog/models/facets.ts'

const rows: CategoryRow[] = [
  { id: 'shoes', parentId: null, name: 'Giày', slug: 'giay', position: 0 },
  { id: 'run', parentId: 'shoes', name: 'Chạy bộ', slug: 'giay-chay-bo', position: 0 },
  { id: 'trail', parentId: 'run', name: 'Trail', slug: 'giay-trail', position: 0 },
  { id: 'court', parentId: 'shoes', name: 'Bóng rổ', slug: 'giay-bong-ro', position: 1 },
  { id: 'socks', parentId: null, name: 'Tất', slug: 'tat', position: 1 },
]

describe('rollUpCategoryCounts', () => {
  it('FR-CAT-02: adds every descendant count to its ancestors and drops zeros', () => {
    const counts = new Map([
      ['shoes', 1],
      ['run', 2],
      ['trail', 3],
    ])

    expect(rollUpCategoryCounts(rows, counts)).toEqual([
      { slug: 'giay', name: 'Giày', count: 6 },
      { slug: 'giay-chay-bo', name: 'Chạy bộ', count: 5 },
      { slug: 'giay-trail', name: 'Trail', count: 3 },
    ])
  })
})
