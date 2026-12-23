import { messageFor } from '../../shared/message-for.ts'

/** Câu báo khi huỷ đơn bị từ chối (05-api mục 4.5). */
export function cancelErrorMessage(error: unknown): string {
  return messageFor(
    error,
    {
      INVALID_TRANSITION: 'Đơn không còn ở trạng thái chờ xác nhận nên không huỷ được nữa.',
      VALIDATION_ERROR: 'Lý do tối đa 500 ký tự.',
    },
    'Không huỷ được đơn. Hãy thử lại.',
  )
}
