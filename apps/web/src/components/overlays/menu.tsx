import { useEffect, useRef, type ReactNode } from 'react'

/** Menu thả xuống bằng `<details>`; chọn một mục, bấm ra ngoài hay Esc là đóng. */
export function Menu({
  trigger,
  className = '',
  children,
}: {
  trigger: ReactNode
  className?: string
  children: ReactNode
}) {
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = () => details.current?.removeAttribute('open')
    const onPointerDown = (event: PointerEvent) => {
      if (!details.current?.contains(event.target as Node)) close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !details.current?.open) return
      close()
      details.current.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])
  return (
    <details ref={details} className={`relative ${className}`}>
      <summary className="cursor-pointer list-none hover:text-neutral-500">{trigger}</summary>
      <div
        className="absolute right-0 z-30 mt-2 w-52 rounded-[10px] bg-white py-2 text-ink shadow-float"
        // Bấm vào mục nào (chuột hay Enter đều sinh `click`) thì menu đóng
        onClick={(event) => event.currentTarget.parentElement?.removeAttribute('open')}
      >
        {children}
      </div>
    </details>
  )
}
