import { describe, expect, it } from 'vitest'
import { createLimiter } from '../../src/shared/infra/limiter.ts'

describe('createLimiter', () => {
  it('NFR-07: runs at most `max` at a time, in arrival order, and frees the slot on error', async () => {
    const limit = createLimiter(2)
    let running = 0
    let peak = 0
    const started: number[] = []
    const work = (n: number) =>
      limit(async () => {
        started.push(n)
        peak = Math.max(peak, ++running)
        await new Promise((resolve) => setTimeout(resolve, 5))
        running--
        if (n === 1) throw new Error('boom')
      })

    const results = await Promise.allSettled([1, 2, 3, 4, 5].map(work))

    expect(peak).toBe(2)
    expect(started).toEqual([1, 2, 3, 4, 5])
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1)
  })
})
