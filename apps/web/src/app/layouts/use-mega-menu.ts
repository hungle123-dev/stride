import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'

// Rê chuột ngang qua menu để tới chỗ khác thì không mở; rời ra chốc lát rồi quay lại thì không đóng
const OPEN_DELAY_MS = 120
const CLOSE_DELAY_MS = 180

/** Mục nào đang mở bảng, và mọi cách mở, đóng nó bằng chuột hay bàn phím. */
export function useMegaMenu() {
  const [open, setOpen] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toggles = useRef(new Map<string, HTMLButtonElement>())
  useEffect(() => () => clearTimeout(timer.current), [])

  const show = (id: string | null, delay = 0) => {
    clearTimeout(timer.current)
    if (delay === 0) setOpen(id)
    else timer.current = setTimeout(() => setOpen(id), delay)
  }

  const navProps = {
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || open === null) return
      toggles.current.get(open)?.focus()
      show(null)
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) show(null)
    },
    onMouseLeave: () => show(null, CLOSE_DELAY_MS),
  }
  /** Đang có bảng mở thì sang mục khác đổi ngay, không chờ. */
  const hover = (id: string) => show(id, open === null ? OPEN_DELAY_MS : 0)
  const toggleProps = (id: string) => ({
    ref: (node: HTMLButtonElement | null) => {
      if (node) toggles.current.set(id, node)
    },
    'aria-expanded': open === id,
    onClick: () => show(open === id ? null : id),
  })
  return { open, close: () => show(null), hover, navProps, toggleProps }
}
