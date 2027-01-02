import { messageFor } from '@/utils/message-for.ts'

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

/** Câu báo khi thanh toán lại bị từ chối (FR-PAY-05). */
export function retryPaymentErrorMessage(error: unknown): string {
  return messageFor(
    error,
    {
      PAYMENT_NOT_ALLOWED:
        'Đơn đã được thanh toán, đã huỷ hoặc đã quá hạn nên không thanh toán lại được.',
      TOO_MANY_REQUESTS: 'Bạn đã mở trang thanh toán quá nhiều lần. Đợi ít phút rồi thử lại.',
    },
    'Không mở được trang thanh toán. Hãy thử lại.',
  )
}

export const returnErrorMessage = (error: unknown) =>
  messageFor(
    error,
    { RETURN_NOT_ALLOWED: 'Đơn này không còn trả hàng được.' },
    'Không gửi được, hãy thử lại.',
  )
