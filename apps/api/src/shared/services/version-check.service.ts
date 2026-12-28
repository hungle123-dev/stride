import { AppError } from '../infra/app-error.ts'

/**
 * Khoá lạc quan cho màn sửa của quản trị: người lưu phải đang cầm đúng bản mới nhất, không thì
 * lần lưu cuối đè mất sửa của người trước. Gọi sau khi đã khoá dòng.
 */
export function assertVersion(current: number, expected: number): void {
  if (current === expected) return
  throw new AppError('VERSION_CONFLICT', {
    detail: 'Nội dung này vừa được sửa ở nơi khác. Tải lại trang rồi làm lại.',
  })
}
