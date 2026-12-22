import { vi } from 'vitest'
import type { Cart, CartLine } from '../api/cart.ts'
import { CATEGORY_TREE, SPORTS } from './mock-api.ts'

export const SIGNED_IN_USER = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER',
} as const

/** Một SKU server giả biết tới; giá là giá bán hiện tại. */
export interface FakeSku {
  skuId: string
  size: string
  productName: string
  productSlug: string
  colorwayName: string
  styleCode: string
  unitPrice: number
  /** Số có thể đặt (≤ 5); 0 là hết hàng. */
  maxQuantity: number
  /** Sản phẩm hoặc phối màu đã ngừng bán. */
  unavailable?: boolean
}

export interface Request {
  method: string
  path: string
  body: unknown
}

export const json = (body: unknown, status = 200) => Response.json(body, { status })

export function problem(status: number, code: string, errors: unknown[] = []) {
  return new Response(JSON.stringify({ status, code, title: code, errors }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

/** BR-07 như cấu hình mặc định của API: 30.000 đ, miễn phí từ 2 triệu. */
function totals(items: CartLine[]): Omit<Cart, 'items'> {
  // Như API: dòng ngừng bán hay hết hàng không tính vào tạm tính
  const counted = items.filter((line) => line.issue === null || line.issue === 'INSUFFICIENT_STOCK')
  const subtotal = counted.reduce((sum, line) => sum + line.lineTotal, 0)
  const shippingFee = subtotal === 0 || subtotal >= 2_000_000 ? 0 : 30_000
  return {
    itemCount: items.reduce((sum, line) => sum + line.quantity, 0),
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    canCheckout: items.length > 0 && items.every((line) => line.issue === null),
  }
}

function lineIssue(sku: FakeSku, quantity: number): CartLine['issue'] {
  if (sku.unavailable === true) return 'UNAVAILABLE'
  if (sku.maxQuantity === 0) return 'OUT_OF_STOCK'
  return sku.maxQuantity < quantity ? 'INSUFFICIENT_STOCK' : null
}

function toLine(sku: FakeSku, quantity: number): CartLine {
  const { maxQuantity, unavailable: _unavailable, ...rest } = sku
  return {
    ...rest,
    quantity,
    image: null,
    originalPrice: null,
    lineTotal: sku.unitPrice * quantity,
    stockStatus: maxQuantity === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK',
    issue: lineIssue(sku, quantity),
    maxQuantity,
  }
}

/**
 * Server giả có giỏ trong bộ nhớ, đủ cho các trang giỏ và đặt hàng. `override` trả Response để
 * giả lập lỗi cho một request; trả undefined thì server xử lý như thường.
 */
export function fakeStore({
  signedIn = true,
  skus = [] as FakeSku[],
  cart = {} as Record<string, number>,
  routes = {} as Record<string, unknown>,
  override = (_request: Request): Response | undefined => undefined,
} = {}) {
  const quantities = new Map(Object.entries(cart))
  const requests: Request[] = []
  const cartBody = (): Cart => {
    const items = [...quantities].flatMap(([skuId, quantity]) => {
      const sku = skus.find((s) => s.skuId === skuId)
      return sku === undefined ? [] : [toLine(sku, quantity)]
    })
    return { items, ...totals(items) }
  }

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = String(input).replace(/^\/api\/v1/, '')
    const method = init?.method ?? 'GET'
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined
    const request = { method, path, body }
    requests.push(request)
    const overridden = override(request)
    if (overridden !== undefined) return overridden
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path === '/auth/refresh') {
      return signedIn
        ? json({ accessToken: 't', user: SIGNED_IN_USER })
        : problem(401, 'UNAUTHENTICATED')
    }
    if (path in routes) return json(routes[path])
    if (path === '/cart' && method === 'GET') return json(cartBody())
    if (path === '/cart' && method === 'DELETE') {
      quantities.clear()
      return new Response(null, { status: 204 })
    }
    const skuId = /^\/cart\/items\/(.+)$/.exec(path)?.[1]
    if (skuId !== undefined && method === 'PUT') {
      quantities.set(skuId, (body as { quantity: number }).quantity)
      return json(cartBody())
    }
    if (skuId !== undefined && method === 'DELETE') {
      quantities.delete(skuId)
      return new Response(null, { status: 204 })
    }
    return problem(404, 'NOT_FOUND')
  })

  return {
    requests,
    writes: () => requests.filter((r) => r.method !== 'GET' && r.path !== '/auth/refresh'),
  }
}
