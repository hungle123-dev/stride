import { AppError } from './app-error.ts'

/**
 * Cho tối đa `max` việc chạy cùng lúc trong tiến trình; việc đến sau xếp hàng theo thứ tự tới.
 * Người đang xếp hàng chưa giữ kết nối database nào. Đã có `maxWaiting` người chờ thì trả 503.
 */
export function createLimiter(max: number, maxWaiting = Infinity) {
  let active = 0
  const waiting: (() => void)[] = []
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (active < max) active++
    else if (waiting.length < maxWaiting)
      await new Promise<void>((resolve) => waiting.push(resolve))
    else {
      throw new AppError('SERVICE_UNAVAILABLE', {
        detail: 'Đang có quá nhiều người cùng lúc. Hãy thử lại sau ít giây.',
        headers: { 'Retry-After': '5' },
      })
    }
    try {
      return await work()
    } finally {
      // Trao thẳng chỗ cho người kế tiếp, không để người mới tới chen vào
      const next = waiting.shift()
      if (next) next()
      else active--
    }
  }
}
