import { vi } from 'vitest'
import type {
  AdminProduct,
  AdminProductSummary,
  ProductInput,
} from '../features/admin/admin-products-api.ts'
import { json, problem, type Request } from './fake-store.ts'
import { CATEGORY_TREE, SPORTS } from './mock-api.ts'

export const ADMIN_USER = {
  id: 'u-admin',
  email: 'admin@stride.local',
  fullName: 'Quản trị Stride',
  role: 'ADMIN',
} as const

export function sampleProduct(n: number, extra: Partial<AdminProduct> = {}): AdminProduct {
  return {
    id: `p${n}`,
    name: `Sản phẩm ${n}`,
    slug: `san-pham-${n}`,
    description: null,
    gender: 'MEN',
    isActive: true,
    createdAt: '2026-12-22T08:00:00.000Z',
    updatedAt: '2026-12-22T08:00:00.000Z',
    category: { slug: 'giay', name: 'Giày' },
    sports: [],
    colorways: [],
    ...extra,
  }
}

const toSummary = ({
  colorways,
  sports: _s,
  description: _d,
  createdAt: _c,
  ...p
}: AdminProduct) => ({
  ...p,
  colorwayCount: colorways.length,
})

function listProducts(products: AdminProduct[], url: URL): Response {
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  const page = Number(url.searchParams.get('page') ?? '1')
  const limit = Number(url.searchParams.get('limit') ?? '20')
  const matches = products.filter((p) => `${p.name} ${p.slug}`.toLowerCase().includes(q))
  const data: AdminProductSummary[] = matches.slice((page - 1) * limit, page * limit).map(toSummary)
  return json({
    data,
    meta: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) },
  })
}

const categoryName = (slug: string) =>
  CATEGORY_TREE.flatMap((c) => [c, ...c.children]).find((c) => c.slug === slug)?.name ?? slug

/** Như API: slug trùng → 409 SLUG_TAKEN; tên rỗng → 400 ở ô `name`. */
function saveProduct(
  products: Map<string, AdminProduct>,
  id: string | null,
  input: Partial<ProductInput>,
) {
  if (input.name === '')
    return problem(400, 'VALIDATION_ERROR', [{ path: 'name', message: 'Nhập tên sản phẩm' }])
  const taken = [...products.values()].some((p) => p.slug === input.slug && p.id !== id)
  if (taken) return problem(409, 'SLUG_TAKEN', [{ path: 'slug', message: 'Slug đã được dùng' }])
  const current = id === null ? sampleProduct(products.size + 1) : products.get(id)
  if (current === undefined) return problem(404, 'NOT_FOUND')
  const { category, sports, ...rest } = input
  const product: AdminProduct = {
    ...current,
    ...rest,
    ...(category !== undefined && { category: { slug: category, name: categoryName(category) } }),
    ...(sports !== undefined && {
      sports: sports.map((slug) => ({
        slug,
        name: SPORTS.find((s) => s.slug === slug)?.name ?? slug,
      })),
    }),
  }
  products.set(product.id, product)
  return json(product, id === null ? 201 : 200)
}

function productRoute(
  products: Map<string, AdminProduct>,
  { method, path, body }: Request,
  url: URL,
) {
  if (path.startsWith('/admin/products?') || path === '/admin/products') {
    return method === 'POST'
      ? saveProduct(products, null, body as ProductInput)
      : listProducts([...products.values()], url)
  }
  const id = /^\/admin\/products\/([^/?]+)$/.exec(path)?.[1]
  if (id === undefined) return undefined
  if (method === 'PATCH') return saveProduct(products, id, body as Partial<ProductInput>)
  const product = products.get(id)
  return product ? json(product) : problem(404, 'NOT_FOUND')
}

function readRequest(input: unknown, init: RequestInit | undefined): Request {
  return {
    method: init?.method ?? 'GET',
    path: String(input).replace(/^\/api\/v1/, ''),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  }
}

/** Server giả của trang quản trị, đăng nhập sẵn bằng nhân viên; dữ liệu nằm trong bộ nhớ. */
export function fakeAdmin({ products = [] as AdminProduct[] } = {}) {
  const state = { products: new Map(products.map((p) => [p.id, p])) }
  const requests: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    requests.push(request)
    const url = new URL(String(input), 'http://localhost')
    if (request.path === '/auth/refresh') return json({ accessToken: 't', user: ADMIN_USER })
    if (request.path === '/categories') return json({ data: CATEGORY_TREE })
    if (request.path === '/sports') return json({ data: SPORTS })
    return productRoute(state.products, request, url) ?? problem(404, 'NOT_FOUND')
  })
  return {
    state,
    requests,
    writes: () => requests.filter((r) => r.method !== 'GET' && r.path !== '/auth/refresh'),
  }
}
