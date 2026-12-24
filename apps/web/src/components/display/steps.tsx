const STEPS = ['Giỏ hàng', 'Thanh toán', 'Hoàn tất']

/** Ba bước mua hàng; `current` đếm từ 1. */
export function Steps({ current }: { current: number }) {
  return (
    <ol aria-label="Các bước mua hàng" className="flex flex-wrap gap-x-2 text-sm text-neutral-500">
      {STEPS.map((label, index) => (
        <li key={label} aria-current={index + 1 === current ? 'step' : undefined} className="group">
          {index > 0 && <span aria-hidden="true">/ </span>}
          <span className="group-aria-[current=step]:font-bold group-aria-[current=step]:text-ink">
            0{index + 1} {label}
          </span>
        </li>
      ))}
    </ol>
  )
}
