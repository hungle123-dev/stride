/** Lỗi của một trường khi `code` là VALIDATION_ERROR (05-api mục 3). */
interface FieldError {
  path: string
  message: string
}

/** Lỗi từ API theo RFC 9457 (docs/05-api.md mục 3). Giao diện dựa vào `code`, không dựa vào `title`. */
export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: number
  readonly code: string
  readonly requestId: string | undefined
  readonly errors: readonly FieldError[]
  /** `errors[]` nguyên dạng: lỗi nghiệp vụ kèm dữ liệu riêng, ví dụ `{ skuId, maxQuantity }`. */
  readonly details: readonly Record<string, unknown>[]
  /** Câu giải thích của server cho trường hợp cụ thể (05-api mục 3), để hiển thị. */
  readonly detail: string | undefined
  /** Số giây phải chờ, từ header `Retry-After` của 429. */
  readonly retryAfter: number | undefined

  constructor(
    status: number,
    code: string,
    title: string,
    requestId: string | undefined,
    extra: {
      errors?: readonly FieldError[]
      details?: readonly Record<string, unknown>[]
      detail?: string | undefined
      retryAfter?: number | undefined
    } = {},
  ) {
    super(title)
    this.status = status
    this.code = code
    this.requestId = requestId
    this.errors = extra.errors ?? []
    this.details = extra.details ?? []
    this.detail = extra.detail
    this.retryAfter = extra.retryAfter
  }
}

interface ProblemBody {
  code?: unknown
  title?: unknown
  detail?: unknown
  requestId?: unknown
  errors?: unknown
}

/**
 * Luật thử lại của mọi query: 4xx là câu trả lời thật, gọi lại cũng vậy; lỗi mạng và 5xx thì
 * thử thêm một lần.
 */
export function retryTransient(failureCount: number, error: Error): boolean {
  // status 0: mất mạng, chưa có phản hồi
  const refused = error instanceof ApiError && error.status >= 400 && error.status < 500
  return failureCount < 1 && !refused
}

/**
 * Tài nguyên không có: 404, hoặc 400 khi định danh trên URL sai định dạng (gõ tay, link hỏng).
 * Trang chi tiết hiện trang "Không tìm thấy" cho cả hai.
 */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400)
}

export interface SessionUser {
  id: string
  email: string
  fullName: string
  role: 'CUSTOMER' | 'WAREHOUSE' | 'SALES' | 'ADMIN'
  emailVerified: boolean
  /** Quyền ở trang quản trị, API quyết định (FR-ADM-12); rỗng với khách */
  permissions: readonly Permission[]
}

export type Permission =
  | 'order:manage'
  | 'return:manage'
  | 'stock:view'
  | 'stock:edit'
  | 'catalog:manage'
  | 'promo:manage'
  | 'review:moderate'
  | 'refund:record'
  | 'report:view'
  | 'audit:view'
  | 'user:manage'

export interface SessionResponse {
  accessToken: string
  user: SessionUser
}

/**
 * Access token chỉ nằm trong biến này, không vào localStorage hay sessionStorage: script lạ
 * (XSS) không đọc được token lâu dài (06-security mục 3). Tải lại trang thì mất, và được lấy
 * lại bằng cookie refresh httpOnly.
 */
let accessToken: string | null = null
let userId: string | null = null
const listeners = new Set<(user: SessionUser | null) => void>()

/** Lưu phiên mới (đăng nhập, đăng ký, refresh) hoặc xoá phiên (null), rồi báo cho giao diện. */
export function setSession(session: SessionResponse | null): void {
  accessToken = session?.accessToken ?? null
  userId = session?.user.id ?? null
  for (const listener of listeners) listener(session?.user ?? null)
}

/** Nghe thay đổi phiên; trả hàm huỷ đăng ký. */
export function onSessionChange(listener: (user: SessionUser | null) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

let refreshing: Promise<SessionUser | null> | null = null

/** Lấy access token mới bằng cookie. Nhiều nơi gọi cùng lúc thì dùng chung một request. */
export function refreshSession(): Promise<SessionUser | null> {
  refreshing ??= withRefreshLock(postRefresh).finally(() => {
    refreshing = null
  })
  return refreshing
}

/** Phản hồi có phân trang (05-api mục 1). */
export interface Paged<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal | undefined
  /** Header riêng của endpoint, ví dụ `Idempotency-Key` khi đặt hàng. */
  headers?: Record<string, string>
}

declare global {
  interface Window {
    /** Request trang danh sách, chi tiết gọi sẵn từ public/early-product.js (PERF-07). */
    strideEarly?: { path: string; response: Promise<Response> }
  }
}

/** Gặp 401 thì refresh rồi thử lại đúng một lần; phản hồi lỗi ném ra `ApiError`. */
async function sendAuthorized(path: string, options: RequestOptions): Promise<Response> {
  const sentAs = userId
  let response = await send(path, options)
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const user = await refreshSession()
    // Tab khác đã đổi tài khoản: gửi lại là làm việc đó dưới tên người khác
    if (user !== null && sentAs !== null && user.id !== sentAs) {
      throw new ApiError(401, 'SESSION_CHANGED', 'Tài khoản đã đổi ở tab khác', undefined)
    }
    if (user !== null) response = await send(path, options)
  }
  if (!response.ok) throw await toApiError(response)
  return response
}

/** Tải một file cần đăng nhập: link thường không gửi kèm access token được. */
export async function apiDownload(path: string): Promise<Blob> {
  return (await sendAuthorized(path, {})).blob()
}

/**
 * Request tới /api/v1; lỗi HTTP ném ra dưới dạng ApiError. Phiên hết hạn thì tự làm mới
 * (05-api mục 4.3), trừ /auth/*: 401 ở đó là sai mật khẩu hay phiên hết hạn thật.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await sendAuthorized(path, options)
  // 202, 204 của API không có nội dung
  if (response.status === 202 || response.status === 204) return undefined as T
  return (await response.json().catch(networkError)) as T
}

/** Mất mạng, hay phản hồi không phải JSON: báo bằng tiếng Việt. Huỷ request thì giữ nguyên. */
function networkError(error: unknown): never {
  if (error instanceof DOMException && error.name === 'AbortError') throw error
  throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ, hãy thử lại', undefined)
}

/**
 * Khoá giữa các tab (Web Locks): hai tab cùng refresh bằng một cookie thì tab sau gửi token
 * vừa bị xoay, server coi là dùng lại và đăng xuất cả hai (FR-AUTH-04). Xếp hàng thì tab sau
 * gửi cookie mới. Trình duyệt không có Web Locks thì chạy thẳng.
 */
function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks
  if (locks === undefined) return work()
  // Trình duyệt chặn lưu trữ thì Web Locks cũng từ chối: chạy thẳng, vẫn đăng nhập được
  return locks.request('stride-auth-refresh', work).catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'SecurityError') return work()
    throw error
  })
}

async function postRefresh(): Promise<SessionUser | null> {
  const response = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { Accept: 'application/json' },
  })
  if (response.status === 401) {
    // Đọc nốt: với `no-store`, Chromium giữ request mở tới khi body được đọc
    await response.text()
    setSession(null)
    return null
  }
  if (!response.ok) throw await toApiError(response)
  const session = (await response.json()) as SessionResponse
  setSession(session)
  return session.user
}

function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, signal } = options
  const early = method === 'GET' ? takeEarly(`/api/v1${path}`) : undefined
  if (early !== undefined) return early.catch(networkError)
  const headers: Record<string, string> = { ...options.headers, Accept: 'application/json' }
  if (accessToken !== null) headers['Authorization'] = `Bearer ${accessToken}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`/api/v1${path}`, {
    method,
    headers,
    ...(body !== undefined && { body: JSON.stringify(body) }),
    ...(signal !== undefined && { signal }),
  }).catch(networkError)
}

async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get('X-Request-Id') ?? undefined
  if (response.headers.get('Content-Type')?.includes('application/problem+json')) {
    const body = (await response.json()) as ProblemBody
    const retryAfter = Number(response.headers.get('Retry-After'))
    return new ApiError(
      response.status,
      typeof body.code === 'string' ? body.code : 'UNKNOWN',
      typeof body.title === 'string' ? body.title : response.statusText,
      typeof body.requestId === 'string' ? body.requestId : requestId,
      {
        errors: fieldErrors(body.errors),
        details: objects(body.errors),
        detail: typeof body.detail === 'string' ? body.detail : undefined,
        retryAfter: retryAfter > 0 ? retryAfter : undefined,
      },
    )
  }
  // Không phải problem+json: thường là proxy không tới được API
  return new ApiError(response.status, 'NETWORK_ERROR', 'Không kết nối được máy chủ', requestId)
}

/**
 * Lấy response đã gọi sẵn khi HTML về, nếu đúng URL này (PERF-07). Chỉ dùng một lần: lần gọi sau
 * (tải lại, đổi trang) đi đường thường. Endpoint gọi sẵn là công khai, nên không cần token.
 */
function takeEarly(url: string): Promise<Response> | undefined {
  const early = window.strideEarly
  if (early?.path !== url) return undefined
  delete window.strideEarly
  return early.response
}

function fieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is FieldError =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as FieldError).path === 'string' &&
      typeof (item as FieldError).message === 'string',
  )
}

function objects(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is Record<string, unknown> => typeof item === 'object' && item !== null,
  )
}
