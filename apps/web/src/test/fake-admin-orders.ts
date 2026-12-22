import type { AdminOrderDetail } from '../features/admin/admin-orders-api.ts'
import type { OrderStatus } from '../features/orders/index.ts'
import { json, sampleOrder, type Request } from './fake-store.ts'

type Orders = Map<string, AdminOrderDetail>

// Bảng SRS mục 3.1 phía nhân viên, chép lại để server giả hành xử như API
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
}

export function sampleAdminOrder(
  n: number,
  extra: Partial<AdminOrderDetail> = {},
): AdminOrderDetail {
  const status = extra.status ?? 'PENDING'
  return {
    ...sampleOrder(n, { status }),
    version: 0,
    customer: { email: `khach${n}@stride.local`, fullName: `Khách ${n}` },
    allowedTransitions: NEXT[status],
    ...extra,
  }
}

function listOrders(orders: Orders, url: URL): Response {
  const status = url.searchParams.get('status')
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  const page = Number(url.searchParams.get('page') ?? '1')
  const limit = Number(url.searchParams.get('limit') ?? '20')
  const matches = [...orders.values()]
    .filter((o) => status === null || o.status === status)
    .filter((o) => `${o.code} ${o.customer.email}`.toLowerCase().includes(q))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return json({
    data: matches.slice((page - 1) * limit, page * limit).map((o) => ({
      code: o.code,
      status: o.status,
      total: o.total,
      itemCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
      customer: o.customer,
      createdAt: o.createdAt,
    })),
    meta: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) },
  })
}

export function adminOrderRoute(orders: Orders, { path }: Request, url: URL) {
  const list = path === '/admin/orders' || path.startsWith('/admin/orders?')
  return list ? listOrders(orders, url) : undefined
}
