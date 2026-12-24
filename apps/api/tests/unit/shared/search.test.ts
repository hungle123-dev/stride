import { describe, expect, it } from 'vitest'
import { escapeLikePattern, normalizeSearchTerm } from '../../../src/shared/models/search.ts'

describe('normalizeSearchTerm', () => {
  it('FR-CAT-06: trims and collapses whitespace', () => {
    expect(normalizeSearchTerm('  giay \t  chay ')).toBe('giay chay')
  })
})

describe('escapeLikePattern', () => {
  it('FR-CAT-06: escapes LIKE wildcards and the escape character', () => {
    expect(escapeLikePattern('50%_off\\')).toBe('50\\%\\_off\\\\')
    expect(escapeLikePattern('giày chạy')).toBe('giày chạy')
  })
})
