import { z } from 'zod'
import { AppError } from '../infra/app-error.ts'

// Câu mặc định của Zod cho luật không có message riêng: khách đọc được thay vì tiếng Anh
z.config(z.locales.vi())

/**
 * Kiểm tra đầu vào bằng Zod; sai thì ném 400 VALIDATION_ERROR với `errors[{ path, message }]`
 * (05-api mục 3). Đổi sang AppError ngay tại đây để ZodError sinh ra do lỗi lập trình ở chỗ khác
 * vẫn thành 500 chứ không bị coi là lỗi của client.
 */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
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
