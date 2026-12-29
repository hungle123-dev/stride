import { describe, expect, it } from 'vitest'
import { createRateCounter } from '../../../src/shared/infra/rate-counter.ts'
import { clientKey } from '../../../src/shared/models/rate-limit.ts'

const NOW = new Date('2026-12-26T10:00:00Z')
const later = (ms: number) => new Date(NOW.getTime() + ms)

describe('rate counter without Redis', () => {
  it('NFR-05: keeps counting in memory, per key and per window', async () => {
    // Cổng 1 luôn đóng
    const counter = createRateCounter('redis://127.0.0.1:1')

    expect((await counter.hit('a', 60_000, NOW)).hits).toBe(1)
    expect((await counter.hit('a', 60_000, later(1))).hits).toBe(2)
    expect((await counter.hit('b', 60_000, NOW)).hits).toBe(1)
    expect(await counter.hit('a', 60_000, later(60_000))).toEqual({
      hits: 1,
      windowStart: later(60_000),
    })
    await counter.clear('a')
    expect((await counter.hit('a', 60_000, later(60_001))).hits).toBe(1)
    await counter.close()
  })

  it('NFR-05: gives a counted attempt back, never below zero', async () => {
    const counter = createRateCounter('redis://127.0.0.1:1')

    await counter.release('a')
    await counter.hit('a', 60_000, NOW)
    await counter.hit('a', 60_000, NOW)
    await counter.release('a')

    expect((await counter.hit('a', 60_000, NOW)).hits).toBe(2)
    await counter.close()
  })

  it('NFR-05: falls back at once, without waiting for a command timeout', async () => {
    const counter = createRateCounter('redis://127.0.0.1:1')
    await counter.hit('a', 60_000, NOW)

    const started = performance.now()
    for (let i = 0; i < 20; i += 1) await counter.hit('a', 60_000, NOW)

    // Chờ hết hạn lệnh (200 ms) thì 20 lần mất 4 giây
    expect(performance.now() - started).toBeLessThan(500)
    await counter.close()
  })
})

describe('clientKey', () => {
  it('NFR-05: groups IPv6 addresses by /64 and keeps IPv4 as is', () => {
    expect(clientKey('203.0.113.7')).toBe('203.0.113.7')
    expect(clientKey('::ffff:203.0.113.7')).toBe('203.0.113.7')
    expect(clientKey('2001:db8:1:2:aaaa::1')).toBe(clientKey('2001:0db8:0001:0002::ffff'))
    expect(clientKey('2001:db8::1')).toBe('2001:db8:0:0::/64')
    expect(clientKey('::1')).toBe('0:0:0:0::/64')
    expect(clientKey(undefined)).toBe('unknown')
  })
})
