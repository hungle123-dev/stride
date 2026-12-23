// Phần dùng chung của các server giả trong test: đọc request của fetch và dựng phản hồi như API.

export interface Request {
  method: string
  path: string
  body: unknown
  /** Header `Idempotency-Key`, nếu có. */
  idempotencyKey?: string
}

export const json = (body: unknown, status = 200) => Response.json(body, { status })

export const noContent = () => new Response(null, { status: 204 })

export function problem(status: number, code: string, errors: unknown[] = []) {
  return new Response(JSON.stringify({ status, code, title: code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

/** Đọc tham số của `fetch` thành request gọn: bỏ tiền tố `/api/v1`, parse body JSON. */
export function readRequest(input: unknown, init: RequestInit | undefined): Request {
  const key = new Headers(init?.headers).get('Idempotency-Key')
  return {
    method: init?.method ?? 'GET',
    path: String(input).replace(/^\/api\/v1/, ''),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
    ...(key !== null && { idempotencyKey: key }),
  }
}
