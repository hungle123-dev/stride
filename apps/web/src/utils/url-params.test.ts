import { describe, expect, it } from 'vitest'
import { readPage, withParam } from './url-params.ts'

describe('readPage', () => {
  it('REF-06: reads ?page= and falls back to page 1 when missing or invalid', () => {
    const page = (search: string) => readPage(new URLSearchParams(search))

    expect(page('page=3')).toBe(3)
    expect(page('')).toBe(1)
    expect(page('page=0')).toBe(1)
    expect(page('page=abc')).toBe(1)
  })
})

describe('withParam', () => {
  it('REF-06: sets a filter and drops the page, since the results changed', () => {
    const next = withParam(new URLSearchParams('q=giay&page=3'), 'q', 'ao')

    expect(next.toString()).toBe('q=ao')
  })
})
