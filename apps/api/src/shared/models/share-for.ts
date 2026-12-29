/**
 * Gọi `load` tối đa một lần mỗi `ttlMs`; ai hỏi trong lúc đó dùng chung một kết quả, kể cả khi
 * nó chưa về. Đọc hỏng thì không giữ.
 */
export function shareFor<T>(ttlMs: number, load: (now: Date) => Promise<T>) {
  let last: { at: number; value: Promise<T> } | undefined
  return (now: Date): Promise<T> => {
    if (last === undefined || now.getTime() - last.at >= ttlMs) {
      const entry = { at: now.getTime(), value: load(now) }
      last = entry
      void entry.value.catch(() => {
        if (last === entry) last = undefined
      })
    }
    return last.value
  }
}
