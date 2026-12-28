import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface CartLineRow {
  quantity: number
  sku: {
    id: string
    size: string
    stock: number
    isActive: boolean
    colorway: {
      name: string
      styleCode: string
      price: number
      salePrice: number | null
      isActive: boolean
      drops: { id: string }[]
      images: { url: string; alt: string }[]
      product: { name: string; slug: string; isActive: boolean }
    }
  }
}

/** Đợt mở bán chưa kết thúc: từ lúc tạo đợt, phối màu không mua được qua giỏ. */
const openDrops = (now: Date) => ({
  where: { endsAt: { gt: now } },
  take: 1,
  select: { id: true },
})

/** Phần của SKU mà một dòng giỏ cần để hiện và tính tiền. */
const lineSkuSelect = (now: Date) =>
  ({
    id: true,
    size: true,
    stock: true,
    isActive: true,
    colorway: {
      select: {
        name: true,
        styleCode: true,
        price: true,
        salePrice: true,
        isActive: true,
        drops: openDrops(now),
        images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
        product: { select: { name: true, slug: true, isActive: true } },
      },
    },
  }) as const

export type CartSkuRow = CartLineRow['sku']

/** SKU theo id, cho giỏ tạm chưa đăng nhập; SKU không tồn tại thì vắng mặt. */
export async function findLineSkus(
  skuIds: string[],
  now: Date,
  db: Db = prisma,
): Promise<CartSkuRow[]> {
  return db.sku.findMany({ where: { id: { in: skuIds } }, select: lineSkuSelect(now) })
}

/** Các dòng trong giỏ của khách, dòng thêm trước đứng trước; chưa có giỏ thì rỗng. */
export async function findCartLines(
  userId: string,
  now: Date,
  db: Db = prisma,
): Promise<CartLineRow[]> {
  return db.cartItem.findMany({
    where: { cart: { userId } },
    orderBy: [{ createdAt: 'asc' }, { skuId: 'asc' }],
    select: {
      quantity: true,
      sku: { select: lineSkuSelect(now) },
    },
  })
}

export interface SkuForCart {
  stock: number
  /** Size, phối màu và sản phẩm đều đang bán (BR-13). */
  isActive: boolean
  /** Phối màu có đợt mở bán chưa kết thúc (FR-DROP-02). */
  dropOnly: boolean
}

/** Phần của SKU để biết có cho vào giỏ được không. */
const addableSelect = (now: Date) =>
  ({
    stock: true,
    isActive: true,
    colorway: {
      select: { isActive: true, drops: openDrops(now), product: { select: { isActive: true } } },
    },
  }) as const

const toSkuForCart = (sku: {
  stock: number
  isActive: boolean
  colorway: { isActive: boolean; drops: unknown[]; product: { isActive: boolean } }
}): SkuForCart => ({
  stock: sku.stock,
  isActive: sku.isActive && sku.colorway.isActive && sku.colorway.product.isActive,
  dropOnly: sku.colorway.drops.length > 0,
})

export async function findSkuForCart(
  skuId: string,
  now: Date,
  db: Db = prisma,
): Promise<SkuForCart | null> {
  const sku = await db.sku.findUnique({ where: { id: skuId }, select: addableSelect(now) })
  return sku === null ? null : toSkuForCart(sku)
}

/** Tồn kho và trạng thái bán của nhiều SKU trong một truy vấn; SKU không tồn tại thì vắng mặt. */
export async function findSkusForCart(
  skuIds: string[],
  now: Date,
  db: Db = prisma,
): Promise<Map<string, SkuForCart>> {
  const skus = await db.sku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, ...addableSelect(now) },
  })
  return new Map(skus.map((sku) => [sku.id, toSkuForCart(sku)]))
}

/** Số lượng từng SKU đang có trong giỏ. */
export async function findCartQuantities(
  cartId: string,
  db: Db = prisma,
): Promise<Map<string, number>> {
  const lines = await db.cartItem.findMany({
    where: { cartId },
    select: { skuId: true, quantity: true },
  })
  return new Map(lines.map((line) => [line.skuId, line.quantity]))
}

/** Id giỏ của khách; chưa có thì tạo (FR-CART-01). */
export async function upsertCart(userId: string, db: Db = prisma): Promise<string> {
  const cart = await db.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: { id: true },
  })
  return cart.id
}

/**
 * Ghi nhận một lần gộp giỏ tạm; false nếu `mergeId` chính là lần gộp gần nhất. Gọi trong
 * transaction của lần gộp, nên gộp hỏng thì lần sau vẫn làm lại được.
 */
export async function claimCartMerge(
  cartId: string,
  mergeId: string,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.cart.updateMany({
    where: { id: cartId, OR: [{ lastMergeId: null }, { lastMergeId: { not: mergeId } }] },
    data: { lastMergeId: mergeId },
  })
  return count === 1
}

/** Số dòng của giỏ, và giỏ đã có dòng `skuId` chưa (đổi số lượng thì không tính là dòng mới). */
export async function findCartLineState(
  cartId: string,
  skuId: string,
  db: Db = prisma,
): Promise<{ lines: number; hasLine: boolean }> {
  const [lines, existing] = await Promise.all([
    db.cartItem.count({ where: { cartId } }),
    db.cartItem.findUnique({ where: { cartId_skuId: { cartId, skuId } }, select: { skuId: true } }),
  ])
  return { lines, hasLine: existing !== null }
}

export async function upsertCartLine(
  cartId: string,
  skuId: string,
  quantity: number,
  db: Db = prisma,
): Promise<void> {
  await db.cartItem.upsert({
    where: { cartId_skuId: { cartId, skuId } },
    create: { cartId, skuId, quantity },
    update: { quantity },
  })
}

export async function deleteCartLine(
  userId: string,
  skuId: string,
  db: Db = prisma,
): Promise<void> {
  await db.cartItem.deleteMany({ where: { skuId, cart: { userId } } })
}

export async function deleteCartLines(userId: string, db: Db = prisma): Promise<void> {
  await db.cartItem.deleteMany({ where: { cart: { userId } } })
}

/** FR-ORD-05: xoá các dòng đã đặt, trong transaction của đơn. */
export async function deleteOrderedLines(
  userId: string,
  skuIds: string[],
  db: Db = prisma,
): Promise<void> {
  await db.cartItem.deleteMany({ where: { cart: { userId }, skuId: { in: skuIds } } })
}
