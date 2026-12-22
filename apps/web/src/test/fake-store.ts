import { vi } from 'vitest'
import type { Address } from '../api/addresses.ts'
import type { Cart, CartLine } from '../api/cart.ts'
import type { OrderDetail } from '../api/orders.ts'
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
  /** Header `Idempotency-Key`, nếu có. */
  idempotencyKey?: string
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

export const address = (n: number, extra: Partial<Address> = {}): Address => ({
  id: `a${n}`,
  recipientName: `Người nhận ${n}`,
  phone: '0901234567',
  province: 'Hà Nội',
  district: 'Quận Ba Đình',
  ward: 'Phường Kim Mã',
  street: `${n} Kim Mã`,
  isDefault: false,
  ...extra,
})

interface StoreState {
  skus: FakeSku[]
  quantities: Map<string, number>
  addresses: Address[]
  /** Đơn theo mã, và mã đơn theo Idempotency-Key (FR-ORD-04). */
  orders: Map<string, OrderDetail>
  keys: Map<string, string>
}

function cartOf(state: StoreState): Cart {
  const items = [...state.quantities].flatMap(([skuId, quantity]) => {
    const sku = state.skus.find((s) => s.skuId === skuId)
    return sku === undefined ? [] : [toLine(sku, quantity)]
  })
  return { items, ...totals(items) }
}

const noContent = () => new Response(null, { status: 204 })

function cartRoute(state: StoreState, { method, path, body }: Request): Response | undefined {
  if (path === '/cart' && method === 'GET') return json(cartOf(state))
  if (path === '/cart' && method === 'DELETE') {
    state.quantities.clear()
    return noContent()
  }
  const skuId = /^\/cart\/items\/(.+)$/.exec(path)?.[1]
  if (skuId === undefined) return undefined
  if (method === 'PUT') {
    state.quantities.set(skuId, (body as { quantity: number }).quantity)
    return json(cartOf(state))
  }
  state.quantities.delete(skuId)
  return noContent()
}

function addressRoute(state: StoreState, { method, path, body }: Request): Response | undefined {
  if (path !== '/me/addresses') return undefined
  if (method === 'GET') return json({ items: state.addresses })
  const created = address(state.addresses.length + 100, body as Partial<Address>)
  state.addresses = [...state.addresses, created]
  return json(created, 201)
}

/** Đặt cả giỏ thành đơn; cùng key thì trả lại đơn cũ với 200. */
function placeOrder(state: StoreState, { body, idempotencyKey = '' }: Request): Response {
  const existing = state.keys.get(idempotencyKey)
  if (existing !== undefined) return json(state.orders.get(existing))
  const { addressId, note } = body as { addressId: string; note?: string }
  const shipTo = state.addresses.find((a) => a.id === addressId)
  if (shipTo === undefined) return problem(404, 'NOT_FOUND')
  const cart = cartOf(state)
  const code = `STR-261222-${String(state.orders.size + 2).repeat(6)}`
  const { id: _id, isDefault: _isDefault, ...shippingAddress } = shipTo
  const order: OrderDetail = {
    code,
    status: 'PENDING',
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    subtotal: cart.subtotal,
    shippingFee: cart.shippingFee,
    total: cart.total,
    shippingAddress,
    note: note ?? null,
    items: cart.items.map((line) => ({ ...line, imageUrl: null })),
    history: [
      {
        fromStatus: null,
        toStatus: 'PENDING',
        reason: null,
        createdAt: '2026-12-22T08:00:00.000Z',
      },
    ],
    cancelledAt: null,
    cancelReason: null,
    createdAt: '2026-12-22T08:00:00.000Z',
  }
  state.orders.set(code, order)
  state.keys.set(idempotencyKey, code)
  state.quantities.clear()
  return json(order, 201)
}

function orderRoute(state: StoreState, request: Request): Response | undefined {
  if (request.path === '/orders' && request.method === 'POST') return placeOrder(state, request)
  const code = /^\/orders\/([^/]+)$/.exec(request.path)?.[1]
  if (code === undefined) return undefined
  const order = state.orders.get(decodeURIComponent(code))
  return order === undefined ? problem(404, 'NOT_FOUND') : json(order)
}

function readRequest(input: unknown, init: RequestInit | undefined): Request {
  const key = new Headers(init?.headers).get('Idempotency-Key')
  return {
    method: init?.method ?? 'GET',
    path: String(input).replace(/^\/api\/v1/, ''),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
    ...(key !== null && { idempotencyKey: key }),
  }
}

/**
 * Server giả có giỏ, sổ địa chỉ và đơn trong bộ nhớ, đủ cho các trang giỏ và đặt hàng.
 * `override` trả Response để giả lập lỗi cho một request; trả undefined thì xử lý như thường.
 */
export function fakeStore({
  signedIn = true,
  skus = [] as FakeSku[],
  cart = {} as Record<string, number>,
  addresses = [] as Address[],
  orders = [] as OrderDetail[],
  routes = {} as Record<string, unknown>,
  override = (_request: Request): Response | undefined => undefined,
} = {}) {
  const state: StoreState = {
    skus,
    quantities: new Map(Object.entries(cart)),
    addresses,
    orders: new Map(orders.map((order) => [order.code, order])),
    keys: new Map(),
  }
  const requests: Request[] = []

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    requests.push(request)
    const { path } = request
    if (path === '/auth/refresh') {
      return signedIn
        ? json({ accessToken: 't', user: SIGNED_IN_USER })
        : problem(401, 'UNAUTHENTICATED')
    }
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path in routes) return json(routes[path])
    return (
      override(request) ??
      cartRoute(state, request) ??
      addressRoute(state, request) ??
      orderRoute(state, request) ??
      problem(404, 'NOT_FOUND')
    )
  })

  return {
    requests,
    state,
    writes: () => requests.filter((r) => r.method !== 'GET' && r.path !== '/auth/refresh'),
  }
}
