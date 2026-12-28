import { z } from 'zod'
import { AppError } from '../infra/app-error.ts'

// Câu mặc định của Zod cho luật không có message riêng: khách đọc được thay vì tiếng Anh
z.config(z.locales.vi())

/** PostgreSQL không chứa được ký tự NUL trong text; để lọt tới câu SQL thì thành 500. */
function hasNul(input: unknown): boolean {
  // Duyệt bằng ngăn xếp: body lồng rất sâu không làm tràn ngăn xếp gọi hàm
  const pending = [input]
  while (pending.length > 0) {
    const value = pending.pop()
    if (typeof value === 'string' && value.includes('\0')) return true
    if (typeof value === 'object' && value !== null) {
      for (const child of Object.values(value)) pending.push(child)
    }
  }
  return false
}

/**
 * Kiểm tra đầu vào bằng Zod; sai thì ném 400 VALIDATION_ERROR với `errors[{ path, message }]`
 * (05-api mục 3). Đổi sang AppError ngay tại đây để ZodError sinh ra do lỗi lập trình ở chỗ khác
 * vẫn thành 500 chứ không bị coi là lỗi của client.
 */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  if (hasNul(input)) {
    throw new AppError('VALIDATION_ERROR', { detail: 'Dữ liệu gửi lên chứa ký tự không hợp lệ.' })
  }
  const result = schema.safeParse(input)
  if (result.success) return result.data
  throw new AppError('VALIDATION_ERROR', {
    detail: 'Dữ liệu gửi lên không hợp lệ.',
    errors: result.error.issues.map((issue) => ({
      path: issue.code === 'unrecognized_keys' ? issue.keys.join(',') : issue.path.join('.'),
      message: issue.message,
    })),
  })
}
