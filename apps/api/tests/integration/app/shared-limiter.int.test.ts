import { setTimeout as sleep } from 'node:timers/promises'
import { afterAll, describe, expect, it } from 'vitest'
import {
  closeSharedLimiters,
  createSharedLimiter,
} from '../../../src/shared/infra/shared-limiter.ts'

afterAll(closeSharedLimiters)

describe('shared limiter', () => {
  it('NFR-15: two processes together never run more than the limit', async () => {
    // Hai limiter riêng, như ở hai bản API: chỉ Redis nối chúng lại
    const limiters = [createSharedLimiter('test', 2), createSharedLimiter('test', 2)]
    let running = 0
    let peak = 0
    const work = async () => {
      peak = Math.max(peak, ++running)
      await sleep(20)
      running--
    }

    await Promise.all(Array.from({ length: 12 }, (_, i) => limiters[i % 2]!(work)))

    expect(peak).toBe(2)
  })
})
