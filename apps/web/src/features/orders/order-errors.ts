import { ApiError } from '../../shared/api-client.ts'

/** Câu báo khi huỷ đơn bị từ chối, theo `code` (05-api mục 4.5). */
export function cancelErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Không huỷ được đơn. Hãy thử lại.'
  switch (error.code) {
    case 'INVALID_TRANSITION':
      return 'Đơn không còn ở trạng thái chờ xác nhận nên không huỷ được nữa.'
    case 'VALIDATION_ERROR':
      return 'Lý do tối đa 500 ký tự.'
    default:
      return `${error.message} (${error.code}).`
  }
}
