import { useEffect, useId, useRef } from 'react'
import { Button } from './button.tsx'

interface ConfirmDialogProps {
  title: string
  text: string
  confirmLabel: string
  onConfirm: () => void
  /** Đã đóng, dù đồng ý hay không: nơi gọi bỏ component đi. */
  onClose: () => void
}

/**
 * Hỏi lại trước khi xoá thứ không lấy lại được; render là mở. `<dialog>` của trình duyệt tự giữ
 * focus ở trong, đóng bằng Esc. Luôn đóng qua `close()` để trình duyệt trả focus về nút đã mở.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, text, confirmLabel, onConfirm, onClose } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const close = () => dialog.current?.close()

  useEffect(() => {
    // StrictMode chạy effect hai lần; mở lại hộp đang mở thì trình duyệt báo lỗi
    if (dialog.current?.open === false) dialog.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onClose={onClose}
      // Bấm ra ngoài khung thì sự kiện rơi vào chính thẻ dialog
      onClick={(event) => event.target === event.currentTarget && close()}
      className="m-auto w-[min(26rem,calc(100%-3rem))] rounded-xl bg-white p-0 text-ink backdrop:bg-ink/36 starting:open:scale-95 starting:open:opacity-0 motion-safe:transition motion-safe:duration-200"
    >
      <div className="space-y-6 p-6">
        <div className="space-y-2">
          <h2 id={`${id}-title`} className="text-xl font-medium">
            {title}
          </h2>
          <p id={`${id}-text`} className="text-neutral-600">
            {text}
          </p>
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={close}>
            Giữ lại
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onConfirm()
              close()
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
