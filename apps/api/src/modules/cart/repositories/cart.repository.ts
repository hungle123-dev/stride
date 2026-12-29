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
 * Gộp các dòng của giỏ tạm trong một câu (FR-CART-06): SKU đã có thì lấy số lớn hơn, nên gửi lại
 * không đổi gì. Dòng mới vào theo thứ tự gửi lên tới khi giỏ đủ `maxLines`; SKU không tồn tại và
 * số lượng dưới 1 bị bỏ qua.
 */
export async function upsertGuestLines(
  cartId: string,
  items: readonly { skuId: string; quantity: number }[],
  { maxLines, maxQuantity }: { maxLines: number; maxQuantity: number },
  db: Db = prisma,
): Promise<void> {
  await db.$executeRaw`
    WITH guest AS (
      SELECT g.sku_id, LEAST(g.quantity, ${maxQuantity}::int) AS quantity, g.position,
        i.sku_id IS NOT NULL AS in_cart
      FROM unnest(${items.map((item) => item.skuId)}::uuid[],
        ${items.map((item) => item.quantity)}::int[]) WITH ORDINALITY
        AS g(sku_id, quantity, position)
      JOIN skus k ON k.id = g.sku_id
      LEFT JOIN cart_items i ON i.cart_id = ${cartId}::uuid AND i.sku_id = g.sku_id
      WHERE g.quantity >= 1
    ), numbered AS (
      SELECT *, row_number() OVER (PARTITION BY in_cart ORDER BY position) AS nth FROM guest
    )
    INSERT INTO cart_items (cart_id, sku_id, quantity, created_at, updated_at)
    SELECT ${cartId}::uuid, sku_id, quantity, clock_timestamp(), clock_timestamp()
    FROM numbered
    WHERE in_cart
      OR nth <= ${maxLines}::int - (SELECT count(*) FROM cart_items WHERE cart_id = ${cartId}::uuid)
    ORDER BY position
    ON CONFLICT (cart_id, sku_id) DO UPDATE
      SET quantity = GREATEST(cart_items.quantity, EXCLUDED.quantity), updated_at = now()`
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
