import { describe, expect, it, vi } from 'vitest'
import { shareFor } from '../../../src/shared/models/share-for.ts'

const at = (ms: number) => new Date(ms)

describe('shareFor', () => {
  it('FR-DROP-04: callers within the window share one read, later ones read again', async () => {
    const load = vi.fn(async () => load.mock.calls.length)
    const read = shareFor(1000, load)

    expect(await Promise.all([read(at(0)), read(at(999))])).toEqual([1, 1])
    expect(await read(at(1000))).toBe(2)
  })

  it('FR-DROP-04: a failed read is not kept', async () => {
    const load = vi.fn(async () => 'ok').mockRejectedValueOnce(new Error('down'))
    const read = shareFor(1000, load)

    await expect(read(at(0))).rejects.toThrow('down')
    expect(await read(at(1))).toBe('ok')
  })

  it('FR-DROP-04: a zero window never reuses', async () => {
    const load = vi.fn(async () => 'ok')
    const read = shareFor(0, load)

    await read(at(0))
    await read(at(0))

    expect(load).toHaveBeenCalledTimes(2)
  })
})
