/** Mã lỗi trả cho client trong trường `code`: docs/05-api.md mục 3. Client dựa vào mã này. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'TOKEN_REUSED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'SLUG_TAKEN'
  | 'STYLE_CODE_TAKEN'
  | 'SIZE_TAKEN'
  | 'INSUFFICIENT_STOCK'
  | 'OUT_OF_STOCK'
  | 'PRICE_CHANGED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'INVALID_TRANSITION'
  | 'VERSION_CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_QUANTITY'
  | 'CART_FULL'
  | 'ADDRESS_LIMIT_REACHED'
  | 'CART_EMPTY'
  | 'ITEM_UNAVAILABLE'
  | 'TOO_MANY_REQUESTS'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR'

/** Tiêu đề hiển thị mặc định cho từng mã. */
export const ERROR_TITLES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Dữ liệu gửi lên không hợp lệ',
  UNAUTHENTICATED: 'Bạn cần đăng nhập',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng',
  TOKEN_REUSED: 'Phiên đăng nhập không còn hợp lệ',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này',
  NOT_FOUND: 'Không tìm thấy',
  EMAIL_TAKEN: 'Email đã được dùng',
  SLUG_TAKEN: 'Slug đã được dùng',
  STYLE_CODE_TAKEN: 'Mã style đã được dùng',
  SIZE_TAKEN: 'Size đã có trong phối màu',
  INSUFFICIENT_STOCK: 'Không đủ hàng',
  OUT_OF_STOCK: 'Một số sản phẩm không đủ hàng',
  PRICE_CHANGED: 'Giá đã thay đổi',
  IDEMPOTENCY_KEY_REUSED: 'Khoá idempotency đã được dùng cho yêu cầu khác',
  INVALID_TRANSITION: 'Không thể chuyển sang trạng thái này',
  VERSION_CONFLICT: 'Dữ liệu vừa được người khác thay đổi',
  PAYLOAD_TOO_LARGE: 'Dữ liệu gửi lên quá lớn',
  INVALID_QUANTITY: 'Số lượng không hợp lệ',
  CART_FULL: 'Giỏ hàng đã đầy',
  ADDRESS_LIMIT_REACHED: 'Sổ địa chỉ đã đầy',
  CART_EMPTY: 'Giỏ hàng trống',
  ITEM_UNAVAILABLE: 'Có sản phẩm đã ngừng bán',
  TOO_MANY_REQUESTS: 'Bạn thao tác quá nhanh, hãy thử lại sau',
  SERVICE_UNAVAILABLE: 'Hệ thống tạm thời chưa sẵn sàng',
  INTERNAL_ERROR: 'Đã có lỗi xảy ra',
}

export interface AppErrorOptions {
  /** Câu giải thích cho người đọc; có thể đổi câu chữ, client không được dựa vào. */
  detail?: string
  /** Chi tiết máy đọc được, ví dụ các SKU thiếu hàng hoặc các trường sai. */
  errors?: readonly unknown[]
  /** Header gửi kèm phản hồi lỗi, ví dụ `Retry-After` của 429. */
  headers?: Readonly<Record<string, string>>
  cause?: unknown
}

/** Lỗi nghiệp vụ có chủ đích. Service ném ra; errorHandler đổi thành problem+json. */
export class AppError extends Error {
  override name = 'AppError'
  readonly code: ErrorCode
  readonly status: number
  readonly detail: string | undefined
  readonly errors: readonly unknown[] | undefined
  readonly headers: Readonly<Record<string, string>>

  constructor(code: ErrorCode, status: number, options: AppErrorOptions = {}) {
    super(options.detail ?? code, { cause: options.cause })
    this.code = code
    this.status = status
    this.detail = options.detail
    this.errors = options.errors
    this.headers = options.headers ?? {}
  }
}
