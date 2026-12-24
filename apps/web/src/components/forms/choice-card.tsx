import type { InputHTMLAttributes, ReactNode } from 'react'

interface ChoiceCardProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: ReactNode
}

/** Thẻ chọn một (địa chỉ, cách trả tiền): cả thẻ bấm được, thẻ đang chọn viền đậm. */
export function ChoiceCard({ children, ...input }: ChoiceCardProps) {
  return (
    <label className="flex cursor-pointer gap-4 rounded-[10px] border border-neutral-300 p-6 transition-colors hover:border-ink has-checked:border-[1.5px] has-checked:border-ink">
      <input type="radio" className="mt-1 size-4 accent-ink" {...input} />
      {children}
    </label>
  )
}
