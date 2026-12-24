import { ApiError } from '@/lib/api-client.ts'

type Message = string | ((error: ApiError) => string)

/**
 * Câu báo lỗi theo `code` của API (05-api mục 3), không theo câu chữ của server. Mã chưa có câu
 * riêng thì hiện tiêu đề kèm mã để khách báo lại được; lỗi không đến từ API (mạng, lập trình)
 * thì hiện `fallback`.
 */
export function messageFor(
  error: unknown,
  messages: Readonly<Record<string, Message>>,
  fallback: string,
): string {
  if (!(error instanceof ApiError)) return fallback
  const message = messages[error.code]
  if (message === undefined) return `${error.message} (${error.code}).`
  return typeof message === 'string' ? message : message(error)
}
