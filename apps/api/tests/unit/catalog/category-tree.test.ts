import { describe, expect, it } from 'vitest'
import {
  buildCategoryTree,
  type CategoryRow,
} from '../../../src/modules/catalog/models/category-tree.ts'

const row = (id: string, parentId: string | null, position: number, name = id): CategoryRow => ({
  id,
  parentId,
  name,
  slug: id,
  position,
})

describe('buildCategoryTree', () => {
  it('FR-CAT-01: nests children and orders every level by position', () => {
    const tree = buildCategoryTree([
      row('b', null, 2),
      row('a2', 'a', 2),
      row('a', null, 1),
      row('a1', 'a', 1),
      row('a1x', 'a1', 0),
    ])

    expect(tree.map((n) => n.id)).toEqual(['a', 'b'])
    expect(tree[0]?.children.map((n) => n.id)).toEqual(['a1', 'a2'])
    expect(tree[0]?.children[0]?.children.map((n) => n.id)).toEqual(['a1x'])
    expect(tree[1]?.children).toEqual([])
  })

  it('FR-CAT-01: breaks position ties by name', () => {
    const tree = buildCategoryTree([row('2', null, 0, 'Tất'), row('1', null, 0, 'Áo')])
    expect(tree.map((n) => n.name)).toEqual(['Áo', 'Tất'])
  })

  it('FR-CAT-01: keeps a node whose parent is missing as a root', () => {
    expect(buildCategoryTree([row('x', 'missing', 0)]).map((n) => n.id)).toEqual(['x'])
  })
})
