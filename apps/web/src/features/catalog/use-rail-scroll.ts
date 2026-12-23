import { useCallback, useEffect, useRef, useState } from 'react'

// Băng chuyền chỉ cuộn khi khách bấm hoặc vuốt, không bao giờ tự chạy (NFR-11)
export function useRailScroll() {
  const ref = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  const update = useCallback(() => {
    const track = ref.current
    if (!track) return
    // Lệch 1 px vì scrollLeft có thể là số lẻ khi trình duyệt phóng to
    setEdges({
      atStart: track.scrollLeft <= 1,
      atEnd: track.scrollLeft + track.clientWidth >= track.scrollWidth - 1,
    })
  }, [])

  useEffect(() => {
    update()
    const track = ref.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(track)
    return () => observer.disconnect()
  }, [update])

  const scroll = (direction: 1 | -1) => {
    const track = ref.current
    if (!track) return
    // Cuộn mượt chỉ khi khách không bật giảm chuyển động (NFR-11)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    track.scrollBy?.({
      left: direction * track.clientWidth * 0.9,
      behavior: reduce ? 'auto' : 'smooth',
    })
  }

  return { ref, ...edges, update, scroll }
}
