import { useEffect, useRef } from 'react'

// Gần đầu trang thì luôn hiện; nhích vài px (ngón tay run, trang tự co giãn) thì không đổi
const ALWAYS_SHOWN_PX = 160
const MIN_MOVE_PX = 8

/**
 * Gắn `data-header-hidden` lên phần tử khi khách cuộn xuống, gỡ ra khi cuộn lên. Ghi thẳng vào DOM
 * chứ không qua state: cuộn trang không được vẽ lại cả cây component.
 */
export function useHideOnScroll() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let last = window.scrollY
    const update = () => {
      const y = window.scrollY
      if (y > ALWAYS_SHOWN_PX && Math.abs(y - last) < MIN_MOVE_PX) return
      ref.current?.toggleAttribute('data-header-hidden', y > ALWAYS_SHOWN_PX && y > last)
      last = y
    }
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return ref
}
