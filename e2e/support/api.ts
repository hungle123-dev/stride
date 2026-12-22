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
}

interface AdminProduct {
  id: string
  slug: string
  isActive: boolean
  colorways: {
    styleCode: string
    isActive: boolean
    skus: { id: string; size: string; stock: number; version: number }[]
  }[]
}

/** Nhân viên đặt tồn một size của sản phẩm đang bán về đúng `stock`; trả size đó. */
export async function stockOneSize(
  request: APIRequestContext,
  stock: number,
): Promise<StockedSize> {
  const admin = await session(request, ADMIN)
  const list = await admin.get<{ data: { id: string; isActive: boolean }[] }>(
    '/admin/products?limit=20',
  )
  for (const { id } of list.data.filter((p) => p.isActive)) {
    const product = await admin.get<AdminProduct>(`/admin/products/${id}`)
    const colorway = product.colorways.find((c) => c.isActive && c.skus.length > 0)
    const sku = colorway?.skus.at(-1)
    if (!colorway || !sku) continue
    await admin.send('PUT', `/admin/skus/${sku.id}/stock`, { stock, version: sku.version })
    return { slug: product.slug, styleCode: colorway.styleCode, size: sku.size, skuId: sku.id }
  }
  throw new Error('Seed không có sản phẩm đang bán nào có size')
}

/** Địa chỉ có sẵn của khách, hoặc một địa chỉ mới: sổ địa chỉ tối đa 10 (FR-AUTH-06). */
async function addressOf(customer: Session): Promise<string> {
  const { items } = await customer.get<{ items: { id: string }[] }>('/me/addresses')
  if (items[0]) return items[0].id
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
