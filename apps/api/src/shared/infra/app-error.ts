/** Mã lỗi trả cho client trong trường `code`: docs/05-api.md mục 3. Client dựa vào mã này. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'TOKEN_REUSED'
  | 'TWO_FACTOR_REQUIRED'
  | 'TWO_FACTOR_INVALID'
  | 'TWO_FACTOR_SETUP_REQUIRED'
  | 'FORBIDDEN'
  | 'ACCOUNT_LOCKED'
  | 'UPLOAD_UNAVAILABLE'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'SLUG_TAKEN'
  | 'STYLE_CODE_TAKEN'
  | 'SIZE_TAKEN'
  | 'PROMO_CODE_TAKEN'
  | 'INSUFFICIENT_STOCK'
  | 'OUT_OF_STOCK'
  | 'PRICE_CHANGED'
  | 'ORDER_TOTAL_LIMIT'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'INVALID_TRANSITION'
  | 'REFUND_NOT_ALLOWED'
  | 'VERSION_CONFLICT'
  | 'ORDER_NOT_PAID'
  | 'RETURN_NOT_ALLOWED'
  | 'PAYMENT_NOT_ALLOWED'
  | 'ORDER_PENDING_LIMIT'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_QUANTITY'
  | 'CART_FULL'
  | 'DROP_ONLY'
  | 'DROP_NOT_OPEN'
  | 'DROP_LIMIT'
  | 'DROP_STARTED'
  | 'ADDRESS_LIMIT_REACHED'
  | 'FAVORITES_FULL'
  | 'STOCK_ALERTS_FULL'
  | 'SIZE_IN_STOCK'
  | 'REVIEW_NOT_ALLOWED'
  | 'CART_EMPTY'
  | 'ITEM_UNAVAILABLE'
  | 'PROMO_CODE_INVALID'
  | 'TOO_MANY_REQUESTS'
  | 'ACCOUNT_IN_USE'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR'

/** Mỗi mã một HTTP status (05-api mục 3), để nơi ném lỗi không phải nhớ và không ghi lệch. */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  TOKEN_REUSED: 401,
  TWO_FACTOR_REQUIRED: 401,
  TWO_FACTOR_INVALID: 401,
  TWO_FACTOR_SETUP_REQUIRED: 403,
  FORBIDDEN: 403,
  ACCOUNT_LOCKED: 403,
  UPLOAD_UNAVAILABLE: 503,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  SLUG_TAKEN: 409,
  STYLE_CODE_TAKEN: 409,
  SIZE_TAKEN: 409,
  PROMO_CODE_TAKEN: 409,
  INSUFFICIENT_STOCK: 409,
  OUT_OF_STOCK: 409,
  PRICE_CHANGED: 409,
  ORDER_TOTAL_LIMIT: 422,
  IDEMPOTENCY_KEY_REUSED: 409,
  INVALID_TRANSITION: 409,
  REFUND_NOT_ALLOWED: 409,
  VERSION_CONFLICT: 409,
  ORDER_NOT_PAID: 409,
  RETURN_NOT_ALLOWED: 409,
  PAYMENT_NOT_ALLOWED: 409,
  ORDER_PENDING_LIMIT: 409,
  PAYLOAD_TOO_LARGE: 413,
  INVALID_QUANTITY: 422,
  CART_FULL: 422,
  ADDRESS_LIMIT_REACHED: 422,
  FAVORITES_FULL: 422,
  STOCK_ALERTS_FULL: 422,
  SIZE_IN_STOCK: 409,
  REVIEW_NOT_ALLOWED: 403,
  CART_EMPTY: 422,
  ITEM_UNAVAILABLE: 422,
  PROMO_CODE_INVALID: 422,
  DROP_ONLY: 409,
  DROP_NOT_OPEN: 409,
  DROP_LIMIT: 409,
  DROP_STARTED: 409,
  TOO_MANY_REQUESTS: 429,
  ACCOUNT_IN_USE: 409,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
}

/** Tiêu đề hiển thị mặc định cho từng mã. */
export const ERROR_TITLES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Dữ liệu gửi lên không hợp lệ',
  UNAUTHENTICATED: 'Bạn cần đăng nhập',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng',
  TOKEN_REUSED: 'Phiên đăng nhập không còn hợp lệ',
  TWO_FACTOR_REQUIRED: 'Cần mã xác thực',
  TWO_FACTOR_INVALID: 'Mã xác thực không đúng',
  TWO_FACTOR_SETUP_REQUIRED: 'Cần bật xác thực hai lớp',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này',
  ACCOUNT_LOCKED: 'Tài khoản đang bị khoá',
  UPLOAD_UNAVAILABLE: 'Chưa tải ảnh lên được',
  NOT_FOUND: 'Không tìm thấy',
  EMAIL_TAKEN: 'Email đã được dùng',
  SLUG_TAKEN: 'Slug đã được dùng',
  STYLE_CODE_TAKEN: 'Mã style đã được dùng',
  SIZE_TAKEN: 'Size đã có trong phối màu',
  PROMO_CODE_TAKEN: 'Mã giảm giá đã có',
  INSUFFICIENT_STOCK: 'Không đủ hàng',
  OUT_OF_STOCK: 'Một số sản phẩm không đủ hàng',
  PRICE_CHANGED: 'Giá đã thay đổi',
  ORDER_TOTAL_LIMIT: 'Đơn hàng vượt hạn mức. Hãy giảm số lượng hoặc chia thành nhiều đơn.',
  IDEMPOTENCY_KEY_REUSED: 'Khoá idempotency đã được dùng cho yêu cầu khác',
  INVALID_TRANSITION: 'Không thể chuyển sang trạng thái này',
  REFUND_NOT_ALLOWED: 'Giao dịch này không cần hoàn tiền',
  VERSION_CONFLICT: 'Dữ liệu vừa được người khác thay đổi',
  ORDER_NOT_PAID: 'Đơn chưa được thanh toán',
  RETURN_NOT_ALLOWED: 'Đơn không còn trả hàng được',
  PAYMENT_NOT_ALLOWED: 'Đơn không thanh toán được nữa',
  ORDER_PENDING_LIMIT: 'Đang có quá nhiều đơn chờ xác nhận',
  PAYLOAD_TOO_LARGE: 'Dữ liệu gửi lên quá lớn',
  INVALID_QUANTITY: 'Số lượng không hợp lệ',
  CART_FULL: 'Giỏ hàng đã đầy',
  ADDRESS_LIMIT_REACHED: 'Sổ địa chỉ đã đầy',
  FAVORITES_FULL: 'Danh sách yêu thích đã đầy',
  STOCK_ALERTS_FULL: 'Đã đăng ký báo hàng quá nhiều',
  SIZE_IN_STOCK: 'Size này đang có hàng',
  REVIEW_NOT_ALLOWED: 'Chưa được đánh giá sản phẩm này',
  CART_EMPTY: 'Giỏ hàng trống',
  ITEM_UNAVAILABLE: 'Có sản phẩm đã ngừng bán',
  PROMO_CODE_INVALID: 'Mã giảm giá không dùng được',
  DROP_ONLY: 'Sản phẩm chỉ bán theo đợt mở bán',
  DROP_NOT_OPEN: 'Đợt chưa mở hoặc đã đóng',
  DROP_LIMIT: 'Mỗi tài khoản một đôi mỗi đợt',
  DROP_STARTED: 'Đợt mở bán đã bắt đầu',
  TOO_MANY_REQUESTS: 'Bạn thao tác quá nhanh, hãy thử lại sau',
  ACCOUNT_IN_USE: 'Chưa xoá được tài khoản',
  SERVICE_UNAVAILABLE: 'Hệ thống tạm thời chưa sẵn sàng',
  INTERNAL_ERROR: 'Đã có lỗi xảy ra',
}

interface AppErrorOptions {
  /** Câu giải thích cho người đọc, kết thúc bằng dấu chấm; có thể đổi câu chữ, client không được dựa vào. */
  detail?: string
  /** Chi tiết máy đọc được, ví dụ các SKU thiếu hàng hoặc các trường sai. */
  errors?: readonly unknown[]
  /** Header gửi kèm phản hồi lỗi, ví dụ `Retry-After` của 429. */
  headers?: Readonly<Record<string, string>>
}

/** Lỗi nghiệp vụ có chủ đích. Service ném ra; errorHandler đổi thành problem+json. */
export class AppError extends Error {
  override name = 'AppError'
  readonly code: ErrorCode
  readonly status: number
  readonly detail: string | undefined
  readonly errors: readonly unknown[] | undefined
  readonly headers: Readonly<Record<string, string>>

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    super(options.detail ?? code)
    this.code = code
    this.status = ERROR_STATUS[code]
    this.detail = options.detail
    this.errors = options.errors
    this.headers = options.headers ?? {}
  }
}

/** `404 NOT_FOUND`; `what` là tên tài nguyên viết thường: `notFound('đơn hàng')`. */
export function notFound(what: string): AppError {
  return new AppError('NOT_FOUND', { detail: `Không tìm thấy ${what}.` })
}

/**
 * Lỗi gắn với một ô của form: `errors` có dạng `{ path, message }` như lỗi của Zod. `message`
 * hiện ngay dưới ô nên viết ngắn, không dấu chấm; `detail` là chính câu đó, thêm dấu chấm.
 */
export function fieldError(
  path: string,
  message: string,
  code: ErrorCode = 'VALIDATION_ERROR',
): AppError {
  return new AppError(code, { detail: `${message}.`, errors: [{ path, message }] })
}

/** 429 kèm số giây phải chờ. */
export function tooManyRequests(retryAfterSeconds: number, detail: string): AppError {
  return new AppError('TOO_MANY_REQUESTS', {
    detail,
    headers: { 'Retry-After': String(retryAfterSeconds) },
  })
}
