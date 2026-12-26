import { useEffect, useState } from 'react'

/** Giờ server, chạy từng giây: chỉ dùng độ lệch so với máy khách, không tin giờ máy khách. */
export function useServerNow(serverNow: string, receivedAt: number): number {
  const [clock, setClock] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return Math.max(clock, receivedAt) + (Date.parse(serverNow) - receivedAt)
}
