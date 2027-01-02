import { vi } from 'vitest'
import type { AdminOrderDetail } from '@/features/admin/api/admin-orders-api.ts'
import type {
  AdminColorway,
  AdminProduct,
  AdminProductSummary,
  ColorwayInput,
  ProductInput,
} from '@/features/admin/api/admin-products-api.ts'
import type { OrderStatus } from '@/features/orders/index.ts'
import { adminOrderRoute, moveOrder } from './fake-admin-orders.ts'
import { CATEGORY_TREE, SPORTS } from './fake-api.ts'
import { json, problem, readRequest, type Request } from './fake-http.ts'
import { changeStock, inventoryRoute } from './fake-inventory.ts'

export const ADMIN_USER = {
  id: 'u-admin',
  email: 'admin@stride.local',
  fullName: 'Quản trị Stride',
  role: 'ADMIN',
  permissions: [
    'order:manage',
    'return:manage',
    'stock:view',
    'stock:edit',
    'catalog:manage',
    'promo:manage',
    'review:moderate',
    'refund:record',
    'report:view',
    'audit:view',
    'user:manage',
  ],
} as const

const NOTHING = { total: 0, previous: 0, changePercent: null }
const DASHBOARD = {
  days: 7,
  from: '2026-12-18',
  to: '2026-12-24',
  revenue: { total: 3_290_000, previous: 0, changePercent: null },
  placedOrders: { total: 2, previous: 0, changePercent: null },
  deliveredOrders: NOTHING,
  series: [
    {
      date: '2026-12-24',
      revenue: 3_290_000,
      orders: 1,
      previousRevenue: 0,
      placed: 2,
      previousPlaced: 0,
      previousOrders: 0,
    },
  ],
  queue: {
    pendingOrders: 2,
    needsRefund: 1,
    underReview: 1,
    openReturns: 0,
    outOfStock: 0,
    lowStock: 3,
    newReviews: 0,
  },
  bestSellers: [],
}

const RECONCILIATIONS = {
  data: [
    {
      day: '2026-12-24',
      checked: 3,
      gatewayChecked: true,
      mismatches: [{ kind: 'AMOUNT', orderCode: 'ST-1', paymentId: 'pay-1' }],
    },
    { day: '2026-12-23', checked: 0, gatewayChecked: false, mismatches: [] },
  ],
}

export function sampleProduct(n: number, overrides: Partial<AdminProduct> = {}): AdminProduct {
  return {
    id: `p${n}`,
    version: 0,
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
    ...overrides,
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
  colorways: [],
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

export function sampleColorway(n: number, overrides: Partial<AdminColorway> = {}): AdminColorway {
  return {
    id: `cw${n}`,
    version: 0,
    styleCode: `TST-${String(n).padStart(3, '0')}`,
    name: 'Đen/Trắng',
    colors: ['BLACK', 'WHITE'],
    price: 3_290_000,
    salePrice: null,
    isActive: true,
    position: n,
    images: [],
    skus: [],
    ...overrides,
  }
}

type Products = Map<string, AdminProduct>

const allColorways = (products: Products) => [...products.values()].flatMap((p) => p.colorways)
const ownerOf = (products: Products, colorwayId: string) =>
  [...products.values()].find((p) => p.colorways.some((c) => c.id === colorwayId))

/** Như API: mã style trùng → 409; giá sale không nhỏ hơn giá gốc → 400 ở ô `salePrice`. */
function colorwayProblem(
  products: Products,
  id: string | null,
  input: Partial<ColorwayInput>,
  current?: AdminColorway,
) {
  if (allColorways(products).some((c) => c.styleCode === input.styleCode && c.id !== id)) {
    return problem(409, 'STYLE_CODE_TAKEN', [
      { path: 'styleCode', message: 'Mã style đã được dùng' },
    ])
  }
  const price = input.price ?? current?.price ?? 0
  const sale = input.salePrice === undefined ? current?.salePrice : input.salePrice
  if (sale !== null && sale !== undefined && sale >= price) {
    return problem(400, 'VALIDATION_ERROR', [
      { path: 'salePrice', message: 'Giá sale phải lớn hơn 0 và nhỏ hơn giá gốc' },
    ])
  }
  return undefined
}

function saveColorway(
  products: Products,
  product: AdminProduct,
  colorway: AdminColorway,
  status: number,
) {
  const others = product.colorways.filter((c) => c.id !== colorway.id)
  const next = {
    ...product,
    colorways: [...others, colorway].toSorted((a, b) => a.position - b.position),
  }
  products.set(product.id, next)
  return json(next, status)
}

function colorwayRoute(products: Products, { method, path, body }: Request) {
  const add = /^\/admin\/products\/([^/]+)\/colorways$/.exec(path)?.[1]
  if (add !== undefined && method === 'POST') {
    const product = products.get(add)
    if (!product) return problem(404, 'NOT_FOUND')
    const input = body as ColorwayInput
    const created = sampleColorway(allColorways(products).length + 1, {
      ...input,
      position: product.colorways.length,
    })
    return colorwayProblem(products, null, input) ?? saveColorway(products, product, created, 201)
  }
  const [, id, sub] = /^\/admin\/colorways\/([^/]+)(\/skus)?$/.exec(path) ?? []
  const product = id === undefined ? undefined : ownerOf(products, id)
  const colorway = product?.colorways.find((c) => c.id === id)
  if (!product || !colorway) return id === undefined ? undefined : problem(404, 'NOT_FOUND')
  if (sub === undefined && method === 'PATCH') {
    const patch = body as Partial<ColorwayInput>
    return (
      colorwayProblem(products, colorway.id, patch, colorway) ??
      saveColorway(products, product, { ...colorway, ...patch }, 200)
    )
  }
  const { size, stock } = body as { size: string; stock: number }
  if (colorway.skus.some((sku) => sku.size === size.toUpperCase())) {
    return problem(409, 'SIZE_TAKEN', [{ path: 'size', message: 'Size đã có' }])
  }
  const sku = {
    id: `sku-${colorway.id}-${size}`,
    size: size.toUpperCase(),
    stock,
    version: 0,
    isActive: true,
  }
  return saveColorway(products, product, { ...colorway, skus: [...colorway.skus, sku] }, 201)
}

/** Server giả của trang quản trị, đăng nhập sẵn bằng nhân viên; dữ liệu nằm trong bộ nhớ. */
const toEntry = ({ id, name, slug }: { id: string; name: string; slug: string }) => ({
  id,
  name,
  slug,
  position: 0,
  isActive: true,
  productCount: 0,
})
const CATEGORY_ENTRIES = CATEGORY_TREE.flatMap((root) => [
  { ...toEntry(root), parentId: null },
  ...root.children.map((child) => ({ ...toEntry(child), parentId: root.id })),
])

export function fakeAdmin({
  products = [] as AdminProduct[],
  orders = [] as AdminOrderDetail[],
  /** Trả Response để giả lỗi cho một request; undefined thì server giả xử lý như thường. */
  override = (_request: Request): Response | undefined => undefined,
} = {}) {
  const state = {
    products: new Map(products.map((p) => [p.id, p])),
    orders: new Map(orders.map((o) => [o.code, o])),
  }
  const requests: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    requests.push(request)
    const overridden = override(request)
    if (overridden) return overridden
    const url = new URL(String(input), 'http://localhost')
    if (request.path === '/auth/refresh') return json({ accessToken: 't', user: ADMIN_USER })
    if (request.path === '/categories') return json({ data: CATEGORY_TREE })
    if (request.path === '/sports') return json({ data: SPORTS })
    if (request.path === '/admin/sports') return json({ data: SPORTS.map(toEntry) })
    if (request.path === '/admin/categories') return json({ data: CATEGORY_ENTRIES })
    if (request.path.startsWith('/admin/dashboard')) return json(DASHBOARD)
    if (request.path === '/admin/payment-reconciliations') return json(RECONCILIATIONS)
    return (
      productRoute(state.products, request, url) ??
      colorwayRoute(state.products, request) ??
      inventoryRoute(state.products, request, url) ??
      adminOrderRoute(state.orders, request, url) ??
      problem(404, 'NOT_FOUND')
    )
  })
  return {
    state,
    requests,
    writes: () => requests.filter((r) => r.method !== 'GET' && r.path !== '/auth/refresh'),
    /** Người khác (hoặc một đơn) vừa đổi tồn kho SKU này. */
    changeStock: (skuId: string, stock: number) => changeStock(state.products, skuId, stock),
    /** Nhân viên khác vừa chuyển trạng thái đơn này. */
    moveOrder: (code: string, to: OrderStatus) => moveOrder(state.orders, code, to),
  }
}
