import { describe, expect, it } from 'vitest'
import { slugify } from './slugify.ts'

describe('slugify', () => {
  it('FR-ADM-02: turns a Vietnamese name into a valid slug', () => {
    expect(slugify('Giày chạy Đường dài  Pace 3!')).toBe('giay-chay-duong-dai-pace-3')
    expect(slugify('  Áo khoác — Gió ')).toBe('ao-khoac-gio')
  })
})
