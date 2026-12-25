import { useId, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/actions/button.tsx'

interface ConfirmDialogProps {
  title: string
  description: string
  action: string
  destructive?: boolean
  onClose: () => void
  onConfirm: () => void
}

/** Hành động an toàn đứng trước để Enter không xác nhận ngoài ý muốn. */
export function ConfirmDialog({
  title,
  description,
  action,
  destructive,
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const label = useId()
  const message = useId()
  useLayoutEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={label}
      aria-describedby={message}
      onCancel={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="fixed inset-0 m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl bg-white text-ink backdrop:bg-ink/45"
    >
      <div className="p-6">
        <h2 id={label} className="text-xl font-semibold">
          {title}
        </h2>
        <p id={message} className="mt-3 text-sm text-neutral-500 wrap-anywhere">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={() => {
              onClose()
              onConfirm()
            }}
          >
            {action}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
