import { vi } from 'vitest'
import type { Address } from '@/features/account/api/addresses-api.ts'
import { REGIONS_PATH } from '@/features/account/api/regions-api.ts'
import type { Cart, CartLine } from '@/features/cart/api/cart-api.ts'
import type { OrderDetail } from '@/features/orders/api/orders-api.ts'
import type { SessionUser } from '@/lib/api-client.ts'
import { CATEGORY_TREE, SPORTS } from './fake-api.ts'
import { json, noContent, problem, readRequest, type Request } from './fake-http.ts'
import { REGIONS } from './fake-regions.ts'

export const SIGNED_IN_USER = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER',
  permissions: [],
  emailVerified: true,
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
  /** Phối màu chỉ bán theo đợt mở bán (FR-DROP-02). */
  dropOnly?: boolean
}

/** BR-07: giỏ tính phí giao tiêu chuẩn, mặc định miễn phí. */
function totals(items: CartLine[]): Omit<Cart, 'items'> {
  // Như API: dòng ngừng bán hay hết hàng không tính vào tạm tính
  const counted = items.filter((line) => line.issue === null || line.issue === 'INSUFFICIENT_STOCK')
  const subtotal = counted.reduce((sum, line) => sum + line.lineTotal, 0)
  const shippingFee = 0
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
  if (sku.dropOnly === true) return 'DROP_ONLY'
  if (sku.maxQuantity === 0) return 'OUT_OF_STOCK'
  return sku.maxQuantity < quantity ? 'INSUFFICIENT_STOCK' : null
}

function toLine(sku: FakeSku, quantity: number): CartLine {
  const { maxQuantity, unavailable: _unavailable, dropOnly: _dropOnly, ...rest } = sku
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

export const sampleAddress = (n: number, overrides: Partial<Address> = {}): Address => ({
  id: `a${n}`,
  recipientName: `Người nhận ${n}`,
  phone: '0901234567',
  province: 'Thành phố Hà Nội',
  district: '',
  ward: 'Phường Ba Đình',
  street: `${n} Kim Mã`,
  isDefault: false,
  ...overrides,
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

/** Như server (FR-CART-06): cộng dồn, tối đa 5 một dòng; dòng chạm 5 có trong `adjustments`. */
function mergeInto(state: StoreState, body: unknown): Cart {
  const adjustments = []
  for (const { skuId, quantity } of (body as { items: { skuId: string; quantity: number }[] })
    .items) {
    const had = state.quantities.get(skuId) ?? 0
    const total = Math.min(5, had + quantity)
    state.quantities.set(skuId, total)
    const added = total - had
    if (added < quantity)
      adjustments.push({ skuId, requested: quantity, added, reason: 'QUANTITY_LIMIT' })
  }
  return { ...cartOf(state), adjustments }
}

const READS = new Set(['/auth/refresh', '/checkout/quote', '/cart/preview'])
const EXPRESS_FEE = 40_000
/** Mã ưu đãi duy nhất server giả biết: giảm 10% tiền hàng (BR-24). */
const PROMO = 'SALE10'

function priceOf(state: StoreState, body: unknown) {
  const { shippingMethod = 'STANDARD', promoCode } = (body ?? {}) as {
    shippingMethod?: OrderDetail['shippingMethod']
    promoCode?: string
  }
  const { subtotal } = cartOf(state)
  const discount = promoCode === PROMO ? Math.floor(subtotal / 10) : 0
  const shippingFee = shippingMethod === 'EXPRESS' ? EXPRESS_FEE : 0
  return {
    shippingMethod,
    promoCode: promoCode ?? null,
    subtotal,
    discount,
    shippingFee,
    total: subtotal - discount + shippingFee,
  }
}

function quoteRoute(state: StoreState, body: unknown): Response {
  const { promoCode } = (body ?? {}) as { promoCode?: string }
  if (promoCode !== undefined && promoCode !== PROMO)
    return problem(422, 'PROMO_CODE_INVALID', [{ path: 'promoCode', reason: 'NOT_FOUND' }])
  return json({
    ...priceOf(state, body),
    shippingOptions: [
      { method: 'STANDARD', fee: 0, minDays: 2, maxDays: 4 },
      { method: 'EXPRESS', fee: EXPRESS_FEE, minDays: 1, maxDays: 2 },
    ],
  })
}

function preview(state: StoreState, body: unknown): Response {
  const { items } = body as { items: { skuId: string; quantity: number }[] }
  const quantities = new Map(items.map((item) => [item.skuId, item.quantity]))
  return json({ ...cartOf({ ...state, quantities }), missing: [] })
}

function cartRoute(state: StoreState, { method, path, body }: Request): Response | undefined {
  if (path === '/cart/preview') return preview(state, body)
  if (path === '/checkout/quote') return quoteRoute(state, body)
  if (path === '/products/pairings') return json({ data: [] })
  if (path === '/cart' && method === 'GET') return json(cartOf(state))
  if (path === '/cart' && method === 'DELETE') {
    state.quantities.clear()
    return noContent()
  }
  if (path === '/cart/merge' && method === 'POST') return json(mergeInto(state, body))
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
  if (method === 'GET') return json({ data: state.addresses })
  const created = sampleAddress(state.addresses.length + 100, body as Partial<Address>)
  state.addresses = [...state.addresses, created]
  return json(created, 201)
}

/** Đặt cả giỏ thành đơn; cùng key thì trả lại đơn cũ với 200. */
function placeOrder(state: StoreState, { body, idempotencyKey = '' }: Request): Response {
  const existing = state.keys.get(idempotencyKey)
  const replayed = existing === undefined ? undefined : state.orders.get(existing)
  if (replayed !== undefined) return json({ ...replayed, paymentUrl: paymentUrlOf(replayed) })
  const {
    addressId,
    note,
    paymentMethod = 'COD',
  } = body as {
    addressId: string
    note?: string
    paymentMethod?: OrderDetail['paymentMethod']
  }
  const shipTo = state.addresses.find((a) => a.id === addressId)
  if (shipTo === undefined) return problem(404, 'NOT_FOUND')
  const cart = cartOf(state)
  const code = `STR-261222-${String(state.orders.size + 2).repeat(6)}`
  const { id: _id, isDefault: _isDefault, ...shippingAddress } = shipTo
  const order: OrderDetail = {
    code,
    status: 'PENDING',
    paymentMethod,
    paymentStatus: 'UNPAID',
    paymentDueAt: paymentMethod === 'ONLINE' ? '2026-12-22T08:15:00.000Z' : null,
    ...priceOf(state, body),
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
    trackingCode: null,
    carrier: null,
    createdAt: '2026-12-22T08:00:00.000Z',
  }
  state.orders.set(code, order)
  state.keys.set(idempotencyKey, code)
  state.quantities.clear()
  return json({ ...order, paymentUrl: paymentUrlOf(order) }, 201)
}

/** Như API: đơn online có trang VNPay của giao dịch đang chờ, đơn COD thì null. */
function paymentUrlOf(order: OrderDetail): string | null {
  if (order.paymentMethod !== 'ONLINE') return null
  return `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_OrderInfo=${order.code}`
}

/** Đơn mẫu để dựng sẵn trong server giả; `n` quyết định mã và ngày đặt. */
export function sampleOrder(n: number, overrides: Partial<OrderDetail> = {}): OrderDetail {
  const createdAt = new Date(Date.UTC(2026, 11, n, 8)).toISOString()
  return {
    code: `STR-2612${String(n).padStart(2, '0')}-ABCDE${'FGHJKLMNPQ'[n % 10]}`,
    status: 'PENDING',
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    paymentDueAt: null,
    subtotal: 1_200_000,
    discount: 0,
    promoCode: null,
    shippingMethod: 'STANDARD',
    shippingFee: 30_000,
    total: 1_230_000,
    shippingAddress: {
      recipientName: 'Nguyễn An',
      phone: '0901234567',
      province: 'Hà Nội',
      district: 'Quận Ba Đình',
      ward: 'Phường Kim Mã',
      street: '12 Kim Mã',
    },
    note: null,
    items: [
      {
        skuId: `k${n}`,
        productSlug: `giay-${n}`,
        productName: `Giày ${n}`,
        colorwayName: 'Đen',
        styleCode: `ST-${n}`,
        size: '42',
        imageUrl: null,
        unitPrice: 1_200_000,
        quantity: 1,
        lineTotal: 1_200_000,
      },
    ],
    history: [{ fromStatus: null, toStatus: 'PENDING', reason: null, createdAt }],
    cancelledAt: null,
    cancelReason: null,
    trackingCode: null,
    carrier: null,
    createdAt,
    ...overrides,
  }
}

function listOrders(state: StoreState, url: URL): Response {
  const page = Number(url.searchParams.get('page') ?? 1)
  const limit = Number(url.searchParams.get('limit') ?? 24)
  const all = [...state.orders.values()].toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
  const data = all.slice((page - 1) * limit, page * limit).map((order) => ({
    code: order.code,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentDueAt: order.paymentDueAt,
    total: order.total,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    firstItem: { productName: order.items[0]?.productName ?? '', imageUrl: null },
    createdAt: order.createdAt,
  }))
  return json({
    data,
    meta: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) },
  })
}

/** Chỉ huỷ được đơn PENDING (BR-08), như API. */
function cancel(state: StoreState, order: OrderDetail, body: unknown): Response {
  if (order.status !== 'PENDING') {
    return problem(409, 'INVALID_TRANSITION', [{ from: order.status, to: 'CANCELLED' }])
  }
  const reason = (body as { reason?: string } | undefined)?.reason ?? null
  const at = '2026-12-23T02:00:00.000Z'
  const cancelled: OrderDetail = {
    ...order,
    status: 'CANCELLED',
    cancelledAt: at,
    cancelReason: reason,
    history: [
      ...order.history,
      { fromStatus: 'PENDING', toStatus: 'CANCELLED', reason, createdAt: at },
    ],
  }
  state.orders.set(order.code, cancelled)
  return json(cancelled)
}

function orderRoute(state: StoreState, request: Request): Response | undefined {
  const url = new URL(request.path, 'http://localhost')
  if (url.pathname === '/orders') {
    return request.method === 'POST' ? placeOrder(state, request) : listOrders(state, url)
  }
  const match = /^\/orders\/([^/]+)(\/cancellation|\/payments)?$/.exec(url.pathname)
  if (match === null) return undefined
  const order = state.orders.get(decodeURIComponent(match[1] ?? ''))
  if (order === undefined) return problem(404, 'NOT_FOUND')
  if (match[2] === '/payments') return json({ ...order, paymentUrl: paymentUrlOf(order) }, 201)
  return match[2] === undefined ? json(order) : cancel(state, order, request.body)
}

/**
 * Server giả có giỏ, sổ địa chỉ và đơn trong bộ nhớ, đủ cho các trang giỏ và đặt hàng.
 * `override` trả Response để giả lập lỗi cho một request; trả undefined thì xử lý như thường.
 */
export function fakeStore({
  signedIn = true,
  user = SIGNED_IN_USER as SessionUser,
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
      return signedIn ? json({ accessToken: 't', user }) : problem(401, 'UNAUTHENTICATED')
    }
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path === REGIONS_PATH) return json(REGIONS)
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
    // Báo giá và xem trước giỏ dùng POST nhưng không ghi gì
    writes: () => requests.filter((r) => r.method !== 'GET' && !READS.has(r.path)),
  }
}
