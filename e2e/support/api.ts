import { randomUUID } from 'node:crypto'
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test'
import { ADMIN, API_URL, CUSTOMER } from './config.ts'

// Dựng dữ liệu cho một hành trình qua API, để hành trình chỉ bấm phần nó kiểm tra
// và chạy lại được trên cùng database.

type Account = { email: string; password: string }

async function ok<T>(response: APIResponse): Promise<T> {
  expect(response.ok(), `${response.url()} → ${response.status()}`).toBe(true)
  return (response.status() === 204 ? undefined : await response.json()) as T
}

async function session(request: APIRequestContext, account: Account) {
  const { accessToken } = await ok<{ accessToken: string }>(
    await request.post(`${API_URL}/auth/login`, { data: account }),
  )
  const headers = { Authorization: `Bearer ${accessToken}` }
  return {
    get: async <T>(path: string) => ok<T>(await request.get(`${API_URL}${path}`, { headers })),
    send: async <T>(method: string, path: string, data?: unknown, extra = {}) =>
      ok<T>(
        await request.fetch(`${API_URL}${path}`, {
          method,
          headers: { ...headers, ...extra },
          ...(data !== undefined && { data }),
        }),
      ),
  }
}

type Session = Awaited<ReturnType<typeof session>>

export interface StockedSize {
  slug: string
  styleCode: string
  size: string
  skuId: string
  colorwayId: string
}

interface AdminProduct {
  id: string
  slug: string
  isActive: boolean
  colorways: {
    id: string
    styleCode: string
    isActive: boolean
    skus: { id: string; size: string; stock: number; version: number }[]
  }[]
}

/**
 * Nhân viên đặt tồn một size của sản phẩm đang bán về đúng `stock`; trả size đó. `from` chọn sản
 * phẩm thứ mấy trong danh sách quản trị (-1 là cuối), để hành trình không giành nhau một đôi.
 */
export async function stockOneSize(
  request: APIRequestContext,
  stock: number,
  from = 0,
): Promise<StockedSize> {
  const admin = await session(request, ADMIN)
  const list = await admin.get<{ data: { id: string; isActive: boolean }[] }>(
    '/admin/products?limit=20',
  )
  for (const { id } of list.data.filter((p) => p.isActive).slice(from)) {
    const product = await admin.get<AdminProduct>(`/admin/products/${id}`)
    const colorway = product.colorways.find((c) => c.isActive && c.skus.length > 0)
    const sku = colorway?.skus.at(-1)
    if (!colorway || !sku) continue
    await admin.send('PUT', `/admin/skus/${sku.id}/stock`, { stock, version: sku.version })
    const { id: colorwayId, styleCode } = colorway
    return { slug: product.slug, styleCode, colorwayId, size: sku.size, skuId: sku.id }
  }
  throw new Error('Seed không có sản phẩm đang bán nào có size')
}

/** Địa chỉ có sẵn của khách, hoặc một địa chỉ mới: sổ địa chỉ tối đa 10 (FR-AUTH-06). */
async function addressOf(customer: Session): Promise<string> {
  const { data } = await customer.get<{ data: { id: string }[] }>('/me/addresses')
  if (data[0]) return data[0].id
  const created = await customer.send<{ id: string }>('POST', '/me/addresses', {
    recipientName: 'Trần Thị Lan',
    phone: '0987654321',
    province: 'Hà Nội',
    district: 'Quận Hoàn Kiếm',
    ward: 'Phường Hàng Bạc',
    street: '8 Hàng Bạc',
  })
  return created.id
}

/** Giỏ của khách chỉ còn `skuIds` (mỗi size một đôi), và khách có sẵn một địa chỉ. */
export async function prepareCustomer(request: APIRequestContext, skuIds: string[] = []) {
  const customer = await session(request, CUSTOMER)
  await customer.send('DELETE', '/cart')
  for (const skuId of skuIds) await customer.send('PUT', `/cart/items/${skuId}`, { quantity: 1 })
  return { customer, addressId: await addressOf(customer) }
}

/** Khách đặt một đôi `skuId`; trả mã đơn. */
export async function placeOrder(request: APIRequestContext, skuId: string): Promise<string> {
  const { customer, addressId } = await prepareCustomer(request, [skuId])
  const cart = await customer.get<{ total: number }>('/cart')
  const order = await customer.send<{ code: string }>(
    'POST',
    '/orders',
    { addressId, expectedTotal: cart.total },
    { 'Idempotency-Key': randomUUID() },
  )
  return order.code
}

/** Nhân viên đưa một đơn mới tới "Đã giao". */
export async function deliverOrder(request: APIRequestContext, code: string): Promise<void> {
  const admin = await session(request, ADMIN)
  const shipment = { carrier: 'GHN', trackingCode: 'GHN123456' }
  for (const to of ['CONFIRMED', 'SHIPPING', 'DELIVERED']) {
    const { version } = await admin.get<{ version: number }>(`/admin/orders/${code}`)
    const extra = to === 'SHIPPING' ? shipment : {}
    await admin.send('POST', `/admin/orders/${code}/transitions`, { to, version, ...extra })
  }
}

/**
 * Đợt mở bán của `colorwayId`, mở sau `opensInMs`. Trả hàm đóng đợt: còn đợt thì sản phẩm không
 * bỏ giỏ được, hành trình sau sẽ vấp.
 */
export async function openDrop(
  request: APIRequestContext,
  colorwayId: string,
  opensInMs: number,
): Promise<() => Promise<void>> {
  const admin = await session(request, ADMIN)
  const at = (ms: number) => new Date(Date.now() + ms).toISOString()
  const { id } = await admin.send<{ id: string }>('POST', '/admin/drops', {
    colorwayId,
    opensAt: at(opensInMs),
    endsAt: at(opensInMs + 10 * 60_000),
  })
  return () => admin.send('PATCH', `/admin/drops/${id}`, { endsAt: at(0) })
}
