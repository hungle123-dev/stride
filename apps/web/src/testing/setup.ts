import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { clearToast } from '@/lib/toast.ts'

// Trang tải riêng (React.lazy) phải biên dịch ở lần mở đầu tiên; 1 giây mặc định không đủ khi máy bận
configure({ asyncUtilTimeout: 4000 })

// jsdom chưa có hai thứ này: cuộn trang (ScrollRestoration) và hộp thoại <dialog>
vi.stubGlobal('scrollTo', () => {})
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
  this.dispatchEvent(new Event('close'))
}

afterEach(() => {
  cleanup()
  clearToast()
  // Giỏ tạm nằm ở localStorage (WEB-12): test sau không thấy giỏ của test trước
  localStorage.clear()
})
