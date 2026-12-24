import type { InputHTMLAttributes, ReactNode } from 'react'

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: ReactNode
}

/** Công tắc bật tắt; vẫn là ô tích thật nên gửi form và đọc màn hình như thường. */
export function Switch({ children, ...input }: SwitchProps) {
  return (
    <label className="flex w-fit cursor-pointer has-disabled:cursor-not-allowed has-disabled:opacity-60 items-center gap-3 font-medium">
      <input
        type="checkbox"
        className="relative h-6 w-11 cursor-pointer disabled:cursor-not-allowed appearance-none rounded-full bg-neutral-400 transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-success checked:before:translate-x-5"
        {...input}
      />
      {children}
    </label>
  )
}
