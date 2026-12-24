import { describe, expect, it } from 'vitest'
import { safeNextPath } from './safe-redirect.ts'

describe('safeNextPath', () => {
  it.each([
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/..//evil.example',
    'https://evil.example',
    '/dang-nhap?tiep=%2F',
  ])('REF-11: sends %j back to the home page', (raw) => {
    expect(safeNextPath(raw)).toBe('/')
  })

  it('REF-11: keeps an internal path with its query and hash', () => {
    expect(safeNextPath('/san-pham?q=gi%C3%A0y#top')).toBe('/san-pham?q=gi%C3%A0y#top')
  })
})
