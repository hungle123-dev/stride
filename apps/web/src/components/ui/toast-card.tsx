import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router'
import { dismissToast, type ToastAction, type ToastItem, type ToastProduct } from '@/lib/toast.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { buttonClass } from './button-class.ts'
import { Icon } from './icon.tsx'

// Lỗi cần đọc kỹ hơn; toast có nút thì cần thời gian để bấm
const SHOW_MS = 4_000
const SHOW_LONG_MS = 7_000
// Bằng `duration-200` bên dưới: trượt ra xong mới gỡ khỏi trang
const EXIT_MS = 200

/** Một toast: tự đóng, nhưng ngừng đếm khi khách đang rê chuột hay đứng focus ở trong. */
export function ToastCard({ item }: { item: ToastItem }) {
  const { id, text, tone = 'success', product, actions = [], focus = false } = item
  const [held, setHeld] = useState(false)
  const { closing, close } = useAutoClose(
    id,
    held,
    tone === 'error' || actions.length > 0 ? SHOW_LONG_MS : SHOW_MS,
  )
  const card = useRef<HTMLDivElement>(null)
  useFocusInside(card, focus)

  return (
    <div
      ref={card}
      role={tone === 'error' ? 'alert' : undefined}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onKeyDown={(event) => event.key === 'Escape' && close()}
      className={`pointer-events-auto space-y-4 rounded-xl bg-white p-4 shadow-toast starting:-translate-y-3 starting:opacity-0 motion-safe:transition motion-safe:duration-200 ${
        closing ? '-translate-y-3 opacity-0' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid size-6 shrink-0 place-items-center rounded-full text-white ${tone === 'error' ? 'bg-danger' : 'bg-success'}`}
        >
          <Icon name={tone === 'error' ? 'alert' : 'check'} className="size-4" />
        </span>
        <p className="flex-1 font-medium">{text}</p>
        <button
          type="button"
          onClick={close}
          className="-m-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-neutral-100"
        >
          <Icon name="close" className="size-5" />
          <span className="sr-only">Đóng thông báo</span>
        </button>
      </div>
      {product && <ProductLine product={product} />}
      {actions.length > 0 && (
        <div className="flex gap-2">
          {actions.map((action, index) => (
            <ActionButton
              key={action.label}
              action={action}
              // Hai nút thì nút sau là bước tiếp theo khách hay cần
              primary={index > 0}
              onDone={close}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ProductLine({ product }: { product: ToastProduct }) {
  const { name, variant, price, imageUrl } = product
  return (
    <div className="flex gap-3 text-sm">
      {imageUrl && (
        <img src={imageUrl} alt="" className="size-18 rounded-lg bg-neutral-100 object-cover" />
      )}
      <div>
        <p className="font-medium">{name}</p>
        <p className="text-neutral-500">{variant}</p>
        <p className="font-medium">{formatVnd(price)}</p>
      </div>
    </div>
  )
}

interface ActionButtonProps {
  action: ToastAction
  primary: boolean
  onDone: () => void
}

function ActionButton({ action, primary, onDone }: ActionButtonProps) {
  const className = buttonClass({
    variant: primary ? 'primary' : 'secondary',
    size: 'sm',
    className: 'flex-1',
  })
  if ('to' in action) {
    return (
      <Link to={action.to} onClick={onDone} className={className}>
        {action.label}
      </Link>
    )
  }
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        action.onClick()
        onDone()
      }}
    >
      {action.label}
    </button>
  )
}

/** Hết giờ hoặc khách bấm đóng: chạy chuyển động ra rồi mới gỡ. */
function useAutoClose(id: number, held: boolean, delay: number) {
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    if (held && !closing) return
    const timer = closing
      ? setTimeout(() => dismissToast(id), EXIT_MS)
      : setTimeout(() => setClosing(true), delay)
    return () => clearTimeout(timer)
  }, [id, held, closing, delay])
  return { closing, close: () => setClosing(true) }
}

/** Đưa focus vào nút đầu tiên của toast; toast đóng khi focus còn ở trong thì trả về chỗ cũ. */
function useFocusInside(card: RefObject<HTMLDivElement | null>, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const before = document.activeElement
    card.current?.querySelector<HTMLElement>('a')?.focus()
    return () => {
      if (before instanceof HTMLElement && document.activeElement === document.body) before.focus()
    }
  }, [card, enabled])
}
