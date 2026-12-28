import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startMetricsServer } from '../../../src/shared/infra/metrics.ts'
import { repeatEvery } from '../../../src/shared/infra/repeat.ts'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('repeatEvery', () => {
  it('NTF-01: runs at once, then waits the interval after each run ends', async () => {
    const task = vi.fn(() => Promise.resolve())
    const loop = repeatEvery('t', 1_000, task, () => {})

    await vi.advanceTimersByTimeAsync(0)
    expect(task).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(999)
    expect(task).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(task).toHaveBeenCalledTimes(2)

    await loop.stop()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(task).toHaveBeenCalledTimes(2)
  })

  it('NTF-01: reports a failed run and keeps going', async () => {
    const errors: unknown[] = []
    const task = vi.fn(() => Promise.reject(new Error('boom')))
    const loop = repeatEvery('t', 10, task, (error) => errors.push(error))

    await vi.advanceTimersByTimeAsync(10)

    expect(task).toHaveBeenCalledTimes(2)
    expect(errors).toHaveLength(2)
    await loop.stop()
  })

  it('NTF-01: stop() waits for the run in progress', async () => {
    let finish = () => {}
    const task = () => new Promise<void>((resolve) => (finish = resolve))
    const loop = repeatEvery('t', 10, task, () => {})
    let stopped = false

    const stopping = loop.stop().then(() => (stopped = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(stopped).toBe(false)
    finish()
    await stopping

    expect(stopped).toBe(true)
  })
})

describe('repeatEvery: số đo', () => {
  it('NFR-13: records the last successful run, not the failed ones', async () => {
    vi.useRealTimers()
    const server = startMetricsServer(0, '127.0.0.1')
    await once(server, 'listening')
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/metrics`
    const lastSuccess = async () =>
      /^task_last_success_timestamp_seconds\{task="metric-test"\} (.+)$/m.exec(
        await (await fetch(url)).text(),
      )![1]
    let broken = false
    let runs = 0
    const task = () => {
      runs++
      return broken ? Promise.reject(new Error('boom')) : Promise.resolve()
    }
    const loop = repeatEvery('metric-test', 5, task, () => {})

    await vi.waitFor(() => expect(runs).toBeGreaterThan(1))
    broken = true
    const frozen = await lastSuccess()
    const seen = runs
    await vi.waitFor(() => expect(runs).toBeGreaterThan(seen + 2))
    expect(await lastSuccess()).toBe(frozen)

    broken = false
    await vi.waitFor(async () =>
      expect(Number(await lastSuccess())).toBeGreaterThan(Number(frozen)),
    )
    await loop.stop()
    server.close()
  })
})
