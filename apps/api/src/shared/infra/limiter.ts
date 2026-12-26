/**
 * Cho tối đa `max` việc chạy cùng lúc trong tiến trình; việc đến sau xếp hàng theo thứ tự tới.
 * Người đang xếp hàng chưa giữ kết nối database nào.
 */
export function createLimiter(max: number) {
  let active = 0
  const waiting: (() => void)[] = []
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (active >= max) await new Promise<void>((resolve) => waiting.push(resolve))
    else active++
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
