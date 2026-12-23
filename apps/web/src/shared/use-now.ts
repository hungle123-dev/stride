import { useEffect, useState } from 'react'

/** Giờ hiện tại (ms), cập nhật mỗi `intervalMs`: để đếm ngược mà không phải tải lại dữ liệu. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
