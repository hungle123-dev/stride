import { trackTask } from './metrics.ts'

export interface Repeating {
  /** Ngừng hẹn lần sau và đợi lần đang chạy xong. */
  stop(): Promise<void>
}

/**
 * Chạy `task` ngay, xong thì đợi `intervalMs` rồi chạy lần sau. Khác `setInterval`: một lần
 * chạy chậm không làm các lần chồng lên nhau. Lỗi được chuyển cho `onError`, vòng lặp chạy tiếp.
 * `name` là nhãn của số đo lần thành công cuối, để cảnh báo biết việc nào đang hỏng.
 */
export function repeatEvery(
  name: string,
  intervalMs: number,
  task: () => Promise<void>,
  onError: (error: unknown) => void,
): Repeating {
  const succeeded = trackTask(name, intervalMs)
  let stopped = false
  let timer: NodeJS.Timeout | undefined
  let running: Promise<void> = Promise.resolve()

  const tick = (): void => {
    running = task()
      .then(succeeded, onError)
      .finally(() => {
        if (!stopped) timer = setTimeout(tick, intervalMs)
      })
  }
  tick()

  return {
    async stop() {
      stopped = true
      clearTimeout(timer)
      await running
    },
  }
}
