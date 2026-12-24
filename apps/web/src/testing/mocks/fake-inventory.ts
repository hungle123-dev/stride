import type { LowStockRow } from '@/features/admin/api/admin-inventory-api.ts'
import type { AdminProduct, AdminSku } from '@/features/admin/api/admin-products-api.ts'
import { json, problem, type Request } from './fake-http.ts'

type Products = Map<string, AdminProduct>

function findSku(products: Products, skuId: string) {
  for (const product of products.values()) {
    for (const colorway of product.colorways) {
      const sku = colorway.skus.find((s) => s.id === skuId)
      if (sku) return { product, colorway, sku }
    }
  }
  return undefined
}

/** Ghi đè một SKU như khi người khác vừa sửa hoặc vừa có đơn trừ kho: `version` tăng 1. */
export function changeStock(products: Products, skuId: string, stock: number): AdminSku {
  const found = findSku(products, skuId)
  if (!found) throw new Error(`Không có SKU ${skuId}`)
  const sku = { ...found.sku, stock, version: found.sku.version + 1 }
  products.set(found.product.id, {
    ...found.product,
    colorways: found.product.colorways.map((c) =>
      c.id === found.colorway.id
        ? { ...c, skus: c.skus.map((s) => (s.id === skuId ? sku : s)) }
        : c,
    ),
  })
  return sku
}

/** Như API: kiểm tra body trước, rồi `version` cũ → 409 kèm số hiện tại (ADR-0005). */
function putStock(products: Products, skuId: string, body: unknown): Response {
  const found = findSku(products, skuId)
  if (!found) return problem(404, 'NOT_FOUND')
  const { stock, version } = body as { stock: number | null; version: number }
  if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0) {
    return problem(400, 'VALIDATION_ERROR', [{ path: 'stock', message: 'Tồn kho không được âm' }])
  }
  if (version !== found.sku.version) {
    return problem(409, 'VERSION_CONFLICT', [
      { stock: found.sku.stock, version: found.sku.version },
    ])
  }
  return json(changeStock(products, skuId, stock))
}

function listSkus(products: Products, url: URL): Response {
  const stock = url.searchParams.get('stock')
  const q = (url.searchParams.get('q') ?? '').toLowerCase()
  const rows = [...products.values()]
    .flatMap((p) =>
      p.colorways.flatMap((c) =>
        c.skus.map((sku) => ({
          ...sku,
          isActive: p.isActive && c.isActive,
          colorway: {
            id: c.id,
            styleCode: c.styleCode,
            name: c.name,
            image: null,
            product: { id: p.id, name: p.name },
          },
        })),
      ),
    )
    .filter((r) => stock !== 'low' || (r.isActive && r.stock <= 3))
    .filter((r) => stock !== 'out' || (r.isActive && r.stock === 0))
    .filter((r) =>
      `${r.colorway.product.name} ${r.colorway.name} ${r.colorway.styleCode}`
        .toLowerCase()
        .includes(q),
    )
    .toSorted((a, b) => a.stock - b.stock || a.id.localeCompare(b.id))
  return json({
    data: rows,
    meta: { page: 1, limit: 20, total: rows.length, totalPages: 1 },
  })
}

function lowStock(products: Products, url: URL): Response {
  const threshold = Number(url.searchParams.get('threshold') ?? '3')
  const page = Number(url.searchParams.get('page') ?? '1')
  const limit = Number(url.searchParams.get('limit') ?? '20')
  const rows: LowStockRow[] = [...products.values()]
    .filter((p) => p.isActive)
    .flatMap((p) =>
      p.colorways
        .filter((c) => c.isActive)
        .flatMap((c) =>
          c.skus.map((sku) => ({
            ...sku,
            colorway: {
              id: c.id,
              styleCode: c.styleCode,
              name: c.name,
              product: { id: p.id, name: p.name },
            },
          })),
        ),
    )
    .filter((row) => row.stock <= threshold)
    .toSorted((a, b) => a.stock - b.stock || a.id.localeCompare(b.id))
  return json({
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) },
  })
}

export function inventoryRoute(products: Products, { method, path, body }: Request, url: URL) {
  if (path.startsWith('/admin/skus/low-stock')) return lowStock(products, url)
  if (path.startsWith('/admin/skus?')) return listSkus(products, url)
  const skuId = /^\/admin\/skus\/([^/]+)\/stock$/.exec(path)?.[1]
  return skuId !== undefined && method === 'PUT' ? putStock(products, skuId, body) : undefined
}
