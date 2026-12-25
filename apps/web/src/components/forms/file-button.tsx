import { buttonClass } from '@/components/actions/button-class.ts'

interface FileButtonProps {
  label: string
  /** Loại file cho phép, như thuộc tính `accept` */
  accept: string
  disabled?: boolean
  onPick: (file: File) => void
}

/** Nút chọn file: ô file thật ẩn trong nhãn, nên bàn phím và trình đọc màn hình vẫn dùng được. */
export function FileButton({ label, accept, disabled = false, onPick }: FileButtonProps) {
  return (
    <label
      className={buttonClass({
        variant: 'secondary',
        size: 'sm',
        className: `cursor-pointer focus-within:outline-2 ${disabled ? 'opacity-50' : ''}`,
      })}
    >
      {label}
      <input
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          // Xoá lựa chọn để chọn lại đúng file đó vẫn chạy
          event.currentTarget.value = ''
          if (file) onPick(file)
        }}
      />
    </label>
  )
}
