import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Trang tải riêng (React.lazy) phải biên dịch ở lần mở đầu tiên; 1 giây mặc định không đủ khi máy bận
configure({ asyncUtilTimeout: 4000 })

afterEach(() => {
  cleanup()
  // Giỏ tạm nằm ở localStorage (WEB-12): test sau không thấy giỏ của test trước
  localStorage.clear()
})
