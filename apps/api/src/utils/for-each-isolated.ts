import { logger } from './logger.ts'

/**
 * Chạy lần lượt từng phần tử của một lô job: phần tử lỗi được ghi log rồi làm tiếp, để nó không
 * chặn các phần tử sau ở mọi lần chạy. Hết lô mới ném lỗi, cho job vẫn bị tính là thất bại.
 */
export async function forEachIsolated<T extends string | { id: string }>(
  items: T[],
  run: (item: T) => Promise<void>,
): Promise<void> {
  const errors: unknown[] = []
  for (const item of items) {
    try {
      await run(item)
    } catch (error) {
      const id = typeof item === 'string' ? item : item.id
      logger.error({ err: error, id }, 'batch item failed')
      errors.push(error)
    }
  }
  if (errors.length > 0) throw new AggregateError(errors, `${errors.length} batch items failed`)
}
