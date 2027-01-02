import { prisma } from '../../../shared/infra/prisma.ts'
import {
  definedOnly,
  rethrowUniqueViolation,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import type { ColorFamily } from '../models/catalog.ts'

/** Mã style trùng (UNIQUE `colorways.style_code`) hoặc size đã có trong phối màu (UNIQUE `skus`). */
const CATALOG_UNIQUE = {
  colorways_style_code_key: 'styleCode',
  skus_colorway_id_size_key: 'size',
} as const

export interface ColorwayWrite {
  styleCode: string
  name: string
  colors: ColorFamily[]
  price: number
  salePrice: number | null
  releasedAt: Date
  isActive: boolean
  images: { url: string; alt: string }[]
}

export interface ColorwayForUpdate extends ColorwayWrite {
  productId: string
  version: number
  product: { isActive: boolean }
}

/** Khoá sản phẩm tới hết transaction, để hai phối màu thêm cùng lúc không trùng vị trí. */
export async function lockProductById(id: string, db: Db = prisma): Promise<boolean> {
  const rows = await db.$queryRaw<unknown[]>`
    SELECT id FROM products WHERE id = ${id}::uuid FOR NO KEY UPDATE`
  return rows.length > 0
}

/** Khoá phối màu rồi mới đọc; null khi không có. */
export async function lockColorwayById(id: string, db: Db): Promise<ColorwayForUpdate | null> {
  await db.$queryRaw`SELECT id FROM colorways WHERE id = ${id}::uuid FOR NO KEY UPDATE`
  return findColorwayForUpdate(id, db)
}

async function findColorwayForUpdate(id: string, db: Db): Promise<ColorwayForUpdate | null> {
  return db.colorway.findUnique({
    where: { id },
    select: {
      productId: true,
      version: true,
      styleCode: true,
      name: true,
      colors: true,
      price: true,
      salePrice: true,
      releasedAt: true,
      isActive: true,
      images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
      product: { select: { isActive: true } },
    },
  })
}

/** Phối màu mới đứng cuối danh sách của sản phẩm. */
export async function findNextColorwayPosition(
  productId: string,
  db: Db = prisma,
): Promise<number> {
  const { _max } = await db.colorway.aggregate({
    where: { productId },
    _max: { position: true },
  })
  return (_max.position ?? -1) + 1
}

const imageRows = (images: ColorwayWrite['images']) =>
  images.map((image, position) => ({ ...image, position }))

export async function insertColorway(
  productId: string,
  position: number,
  { images, ...colorway }: ColorwayWrite,
  db: Db = prisma,
): Promise<string> {
  const row = await rethrowUniqueViolation(
    () =>
      db.colorway.create({
        data: { ...colorway, productId, position, images: { create: imageRows(images) } },
        select: { id: true },
      }),
    CATALOG_UNIQUE,
  )
  return row.id
}

/** Có `images` thì thay cả danh sách ảnh; cả lệnh là một transaction (nested write). */
export async function updateColorwayById(
  id: string,
  { images, ...changes }: Changes<ColorwayWrite>,
  db: Db = prisma,
): Promise<void> {
  await rethrowUniqueViolation(
    () =>
      db.colorway.update({
        where: { id },
        data: {
          ...definedOnly(changes),
          version: { increment: 1 },
          ...(images !== undefined && { images: { deleteMany: {}, create: imageRows(images) } }),
        },
        select: { id: true },
      }),
    CATALOG_UNIQUE,
  )
}

export async function insertSku(
  colorwayId: string,
  sku: { size: string; sizeOrder: number },
  db: Db = prisma,
): Promise<string> {
  const row = await rethrowUniqueViolation(
    () => db.sku.create({ data: { ...sku, colorwayId }, select: { id: true } }),
    CATALOG_UNIQUE,
  )
  return row.id
}
