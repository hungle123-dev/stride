import { useEffect, useRef } from 'react'
import { useBlocker } from 'react-router'
import { hasUnsaved } from '@/hooks/use-unsaved.ts'
import { ConfirmDialog } from './confirm-dialog.tsx'

/** Hỏi lại trước khi rời chỗ đang sửa dở, kể cả đóng tab (trình duyệt tự hỏi). */
export function UnsavedGuard() {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsaved() &&
      currentLocation.pathname + currentLocation.search !==
        nextLocation.pathname + nextLocation.search,
  )
  const leaving = useRef(false)
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  if (blocker.state !== 'blocked') return null
  return (
    <ConfirmDialog
      title="Bỏ những thay đổi chưa lưu?"
      description="Phần bạn vừa sửa chưa được lưu và sẽ mất."
      action="Rời đi"
      destructive
      // Hộp thoại đóng trước khi xác nhận: đợi một nhịp để biết có phải khách chọn rời đi
      onClose={() => queueMicrotask(() => !leaving.current && blocker.reset())}
      onConfirm={() => {
        leaving.current = true
        blocker.proceed()
        queueMicrotask(() => (leaving.current = false))
      }}
    />
  )
}
