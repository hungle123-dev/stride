import { ApiError } from '@/lib/api-client.ts'

export interface FormErrors {
  /** Lỗi chung của cả form (hiện ở đầu form). */
  form?: string
  /** Lỗi theo tên ô nhập. */
  fields: Partial<Record<string, string>>
}

export const NO_ERRORS: FormErrors = { fields: {} }

/** Đổi lỗi API thành lỗi hiển thị, dựa vào `code` (05-api mục 3), không dựa vào câu chữ. */
export function formErrorsFrom(error: unknown): FormErrors {
  if (!(error instanceof ApiError)) return { form: 'Có lỗi xảy ra, hãy thử lại.', fields: {} }
  switch (error.code) {
    case 'INVALID_CREDENTIALS':
      return { form: 'Email hoặc mật khẩu không đúng.', fields: {} }
    case 'TWO_FACTOR_REQUIRED':
      return { fields: { code: 'Nhập mã 6 số từ ứng dụng xác thực, hoặc một mã dự phòng.' } }
    case 'TWO_FACTOR_INVALID':
      return { fields: { code: 'Mã xác thực không đúng.' } }
    case 'ACCOUNT_LOCKED':
      return { form: 'Tài khoản đang bị khoá. Hãy liên hệ cửa hàng.', fields: {} }
    case 'EMAIL_TAKEN':
      return { fields: { email: 'Email này đã được đăng ký.' } }
    case 'TOO_MANY_REQUESTS': {
      const minutes = Math.ceil((error.retryAfter ?? 60) / 60)
      return { form: `Bạn đã thử quá nhiều lần. Hãy thử lại sau ${minutes} phút.`, fields: {} }
    }
    case 'ACCOUNT_IN_USE':
      return {
        form: 'Chưa xoá được: còn đơn đang xử lý, yêu cầu trả hàng đang mở hoặc khoản chờ hoàn tiền.',
        fields: {},
      }
    case 'SLUG_TAKEN':
      return { fields: { slug: 'Slug này đã có sản phẩm khác dùng.' } }
    case 'STYLE_CODE_TAKEN':
      return { fields: { styleCode: 'Mã style này đã có phối màu khác dùng.' } }
    case 'SIZE_TAKEN':
      return { fields: { size: 'Phối màu này đã có size đó.' } }
    case 'ADDRESS_LIMIT_REACHED':
      return { form: 'Sổ địa chỉ đã đủ 10 địa chỉ. Hãy xoá bớt trước khi thêm.', fields: {} }
    case 'REVIEW_NOT_ALLOWED':
      return { form: 'Bạn chỉ đánh giá được sản phẩm đã nhận hàng.', fields: {} }
    case 'VALIDATION_ERROR': {
      const fields: Record<string, string> = {}
      for (const { path, message } of error.errors) fields[path] ??= message
      return Object.keys(fields).length > 0 ? { fields } : { form: error.message, fields: {} }
    }
    default:
      return { form: `${error.message} (${error.code}).`, fields: {} }
  }
}
