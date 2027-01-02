import type { AdminOrderDetail } from '@/features/admin/api/admin-orders-api.ts'
import type { OrderStatus } from '@/features/orders/index.ts'
import { json, problem, type Request } from './fake-http.ts'
import { sampleOrder } from './fake-store.ts'

type Orders = Map<string, AdminOrderDetail>

// Bảng SRS mục 3.1 phía nhân viên, chép lại để server giả hành xử như API
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
}

export function sampleAdminOrder(
  n: number,
  overrides: Partial<AdminOrderDetail> = {},
): AdminOrderDetail {
  const status = overrides.status ?? 'PENDING'
  const order = sampleOrder(n, { status })
  // Đơn huỷ mà đã thu tiền thì có một khoản chờ hoàn, như API
  const owed = status === 'CANCELLED' && overrides.paymentStatus === 'PAID'
  const payment = {
    id: `pay-${n}`,
    amount: order.total,
    gatewayTransactionNo: `1470000${n}`,
    createdAt: order.createdAt,
    refundedAt: null,
    needsRefund: true,
  }
  return {
    ...order,
    needsRefund: owed,
    suspectedCharge: (overrides.suspectPayments ?? []).length > 0,
    suspectPayments: [],
    returnRefunded: 0,
    payments: owed ? [payment] : [],
    version: 0,
    customer: { email: `khach${n}@stride.local`, fullName: `Khách ${n}` },
    allowedTransitions: NEXT[status],
    ...overrides,
  }
}

/** Đổi trạng thái như API: một dòng lịch sử, `version` tăng 1; giao xong thì đã thu tiền. */
export function moveOrder(
  orders: Orders,
  code: string,
  to: OrderStatus,
  reason: string | null = null,
): AdminOrderDetail {
  const order = orders.get(code)
  if (!order) throw new Error(`Không có đơn ${code}`)
  const at = new Date(Date.parse(order.createdAt) + (order.version + 1) * 3_600_000).toISOString()
  const next: AdminOrderDetail = {
    ...order,
    status: to,
    version: order.version + 1,
    allowedTransitions: NEXT[to],
    history: [...order.history, { fromStatus: order.status, toStatus: to, reason, createdAt: at }],
    ...(to === 'DELIVERED' && { paymentStatus: 'PAID' as const }),
    ...(to === 'CANCELLED' && { cancelledAt: at, cancelReason: reason }),
  }
  orders.set(code, next)
  return next
}

/** Thứ tự kiểm tra như 05-api mục 4.6: `version`, bảng chuyển, rồi lý do huỷ. */
function transition(orders: Orders, code: string, body: unknown): Response {
  const order = orders.get(code)
  if (!order) return problem(404, 'NOT_FOUND')
  const { to, reason, version } = body as { to: OrderStatus; reason?: string; version: number }
  if (version !== order.version) {
    return problem(409, 'VERSION_CONFLICT', [{ status: order.status, version: order.version }])
  }
  if (!NEXT[order.status].includes(to)) {
    return problem(409, 'INVALID_TRANSITION', [{ from: order.status, to }])
  }
  if (to === 'CANCELLED' && order.status !== 'PENDING' && !reason) {
    return problem(400, 'VALIDATION_ERROR', [{ path: 'reason', message: 'Nhập lý do' }])
  }
  return json(moveOrder(orders, code, to, reason ?? null))
}

function changeTracking(orders: Orders, code: string, body: unknown): Response {
  const order = orders.get(code)
  if (!order) return problem(404, 'NOT_FOUND')
  const { trackingCode, version } = body as { trackingCode: string; version: number }
  if (version !== order.version) return problem(409, 'VERSION_CONFLICT')
  const next = { ...order, trackingCode, version: version + 1 }
  orders.set(code, next)
  return json(next)
}

function listOrders(orders: Orders, url: URL): Response {
  const status = url.searchParams.get('status')
  const refund = url.searchParams.get('needsRefund') === 'true'
  const review = url.searchParams.get('underReview') === 'true'
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  const page = Number(url.searchParams.get('page') ?? '1')
  const limit = Number(url.searchParams.get('limit') ?? '20')
  const matches = [...orders.values()]
    .filter((o) => !refund || o.needsRefund)
    .filter((o) => !review || o.suspectedCharge)
    .filter((o) => refund || status === null || o.status === status)
    .filter((o) => `${o.code} ${o.customer.email}`.toLowerCase().includes(q))
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
  return json({
    data: matches.slice((page - 1) * limit, page * limit).map((o) => ({
      code: o.code,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      total: o.total,
      itemCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
      customer: o.customer,
      createdAt: o.createdAt,
      needsRefund: o.needsRefund,
      suspectedCharge: o.suspectedCharge,
    })),
    meta: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) },
  })
}

function recordRefund(orders: Orders, code: string, paymentId: string): Response {
  const order = orders.get(code)
  if (!order) return problem(404, 'NOT_FOUND')
  if (!order.payments.some((p) => p.id === paymentId && p.needsRefund)) {
    return problem(409, 'REFUND_NOT_ALLOWED')
  }
  const payments = order.payments.map((p) =>
    p.id === paymentId ? { ...p, refundedAt: p.createdAt, needsRefund: false } : p,
  )
  const next = { ...order, payments, needsRefund: payments.some((p) => p.needsRefund) }
  orders.set(code, next)
  return json(next)
}

function reviewPayment(orders: Orders, code: string, paymentId: string, body: unknown): Response {
  const order = orders.get(code)
  if (!order) return problem(404, 'NOT_FOUND')
  if (!order.suspectPayments.some((p) => p.id === paymentId)) {
    return problem(409, 'INVALID_TRANSITION')
  }
  const { charged } = body as { charged: boolean }
  const next: AdminOrderDetail = {
    ...order,
    suspectPayments: order.suspectPayments.filter((p) => p.id !== paymentId),
    suspectedCharge: order.suspectPayments.length > 1,
    ...(charged && { paymentStatus: 'PAID' as const }),
  }
  orders.set(code, next)
  return json(next)
}

export function adminOrderRoute(orders: Orders, { method, path, body }: Request, url: URL) {
  if (path === '/admin/orders' || path.startsWith('/admin/orders?')) return listOrders(orders, url)
  const refund = /^\/admin\/orders\/([^/]+)\/payments\/([^/]+)\/refund$/.exec(path)
  if (refund && method === 'POST') return recordRefund(orders, refund[1] ?? '', refund[2] ?? '')
  const review = /^\/admin\/orders\/([^/]+)\/payments\/([^/]+)\/review$/.exec(path)
  if (review && method === 'POST')
    return reviewPayment(orders, review[1] ?? '', review[2] ?? '', body)
  const tracking = /^\/admin\/orders\/([^/]+)\/tracking$/.exec(path)
  if (tracking && method === 'PATCH') return changeTracking(orders, tracking[1] ?? '', body)
  const [, code, sub] = /^\/admin\/orders\/([^/?]+)(\/transitions)?$/.exec(path) ?? []
  if (code === undefined) return undefined
  if (sub !== undefined && method === 'POST') return transition(orders, code, body)
  const order = orders.get(code)
  return order ? json(order) : problem(404, 'NOT_FOUND')
}
