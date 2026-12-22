/** Lỗi từ API theo RFC 9457 (docs/05-api.md mục 3). Giao diện dựa vào `code`, không dựa vào `title`. */
export class ApiError extends Error {
  override name = 'ApiError'
  readonly status: number
  readonly code: string
  readonly requestId: string | undefined

  constructor(status: number, code: string, title: string, requestId: string | undefined) {
    super(title)
    this.status = status
    this.code = code
    this.requestId = requestId
  }
}

interface ProblemBody {
  code?: unknown
  title?: unknown
  requestId?: unknown
}

async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get('X-Request-Id') ?? undefined
  if (response.headers.get('Content-Type')?.includes('application/problem+json')) {
    const body = (await response.json()) as ProblemBody
    return new ApiError(
      response.status,
      typeof body.code === 'string' ? body.code : 'UNKNOWN',
      typeof body.title === 'string' ? body.title : response.statusText,
      typeof body.requestId === 'string' ? body.requestId : requestId,
    )
  }
  // Không phải problem+json: thường là proxy không tới được API
  return new ApiError(response.status, 'NETWORK_ERROR', 'Không kết nối được máy chủ', requestId)
}

/** GET tới /api/v1. Lỗi HTTP được ném ra dưới dạng ApiError. */
export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...init?.headers },
  })
  if (!response.ok) throw await toApiError(response)
  return (await response.json()) as T
}
