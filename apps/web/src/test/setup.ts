import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Giỏ tạm nằm ở localStorage (WEB-12): test sau không thấy giỏ của test trước
  localStorage.clear()
})
