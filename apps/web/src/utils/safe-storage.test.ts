import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStored, writeStored } from './safe-storage.ts'

afterEach(() => vi.restoreAllMocks())

describe('safe storage', () => {
  it('US-12: keeps working in memory when the browser blocks storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })

    writeStored('k', 'v')

    expect(readStored('k')).toBe('v')
    writeStored('k', null)
    expect(readStored('k')).toBeNull()
  })
})
