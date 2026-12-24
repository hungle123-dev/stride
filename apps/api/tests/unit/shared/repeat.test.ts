import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
    const loop = repeatEvery(1_000, task, () => {})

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
    const loop = repeatEvery(10, task, (error) => errors.push(error))

    await vi.advanceTimersByTimeAsync(10)

    expect(task).toHaveBeenCalledTimes(2)
    expect(errors).toHaveLength(2)
    await loop.stop()
  })

  it('NTF-01: stop() waits for the run in progress', async () => {
    let finish = () => {}
    const task = () => new Promise<void>((resolve) => (finish = resolve))
    const loop = repeatEvery(10, task, () => {})
    let stopped = false

    const stopping = loop.stop().then(() => (stopped = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(stopped).toBe(false)
    finish()
    await stopping

    expect(stopped).toBe(true)
  })
})
