import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { matchesText } from '../../../shared/repositories/text-search.repository.ts'
import {
  definedOnly,
  rethrowUniqueViolation,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import type { Gender } from '../models/catalog.ts'

/** Slug sản phẩm đã có (UNIQUE `products.slug`); service đổi thành 409 `SLUG_TAKEN`. */
const PRODUCT_UNIQUE = { products_slug_key: 'slug' } as const

const SUMMARY_SELECT = {
  id: true,
  name: true,
  slug: true,
  gender: true,
  isActive: true,
  updatedAt: true,
  category: { select: { slug: true, name: true } },
  _count: { select: { colorways: true } },
  colorways: {
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: {
      styleCode: true,
      name: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
    },
  },
} satisfies Prisma.ProductSelect

const DETAIL_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  gender: true,
  isActive: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { slug: true, name: true } },
  sports: { select: { sport: { select: { slug: true, name: true } } } },
  colorways: {
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      version: true,
      styleCode: true,
      name: true,
      colors: true,
      price: true,
      salePrice: true,
      isActive: true,
      position: true,
      images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
      skus: {
        orderBy: { sizeOrder: 'asc' },
        select: { id: true, size: true, stock: true, version: true, isActive: true },
      },
    },
  },
} satisfies Prisma.ProductSelect

export type AdminProductSummaryRow = Prisma.ProductGetPayload<{ select: typeof SUMMARY_SELECT }>
export type AdminProductDetailRow = Prisma.ProductGetPayload<{ select: typeof DETAIL_SELECT }>

export interface NewProduct {
  name: string
  slug: string
  description: string | null
  gender: Gender
  categoryId: string
  isActive: boolean
  sportIds: string[]
}

/** Trường nào có mới đổi; có `sportIds` thì thay cả danh sách môn. */
export type ProductChanges = Changes<NewProduct>

// Trang quản trị thấy cả sản phẩm ẩn (FR-ADM-01), nên không lọc theo is_active. Bỏ dấu như tìm
// kiếm của khách (FR-CAT-06): gõ "giay" ra "Giày"
async function searchWhere(q: string | undefined, db: Db): Promise<Prisma.ProductWhereInput> {
  if (q === undefined || q === '') return {}
  const named = matchesText(q, Prisma.sql`name`, Prisma.sql`slug`)
  const styled = matchesText(q, Prisma.sql`c.style_code`)
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM products
    WHERE ${named}
      OR EXISTS (SELECT 1 FROM colorways c WHERE c.product_id = products.id AND ${styled})`
  return { id: { in: rows.map((row) => row.id) } }
}

export async function countAdminProducts(q: string | undefined, db: Db = prisma): Promise<number> {
  return db.product.count({ where: await searchWhere(q, db) })
}

export async function findAdminProducts(
  q: string | undefined,
  page: PageWindow,
  db: Db = prisma,
): Promise<AdminProductSummaryRow[]> {
  return db.product.findMany({
    where: await searchWhere(q, db),
    select: SUMMARY_SELECT,
    // Hoà thì xếp theo id để phân trang không lặp hay sót dòng
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...page,
  })
}

export async function findAdminProductById(
  id: string,
  db: Db = prisma,
): Promise<AdminProductDetailRow | null> {
  return db.product.findUnique({ where: { id }, select: DETAIL_SELECT })
}

export async function insertProduct(data: NewProduct, db: Db = prisma): Promise<string> {
  const { sportIds, ...product } = data
  const row = await rethrowUniqueViolation(
    () =>
      db.product.create({
        data: { ...product, sports: { create: sportIds.map((sportId) => ({ sportId })) } },
        select: { id: true },
      }),
    PRODUCT_UNIQUE,
  )
  return row.id
}

export async function updateProductById(
  id: string,
  data: ProductChanges,
  db: Db = prisma,
): Promise<void> {
  const { sportIds, ...product } = data
  await rethrowUniqueViolation(
    () =>
      db.product.update({
        where: { id },
        data: {
          ...definedOnly(product),
          version: { increment: 1 },
          ...(sportIds !== undefined && {
            sports: { deleteMany: {}, create: sportIds.map((sportId) => ({ sportId })) },
          }),
        },
        select: { id: true },
      }),
    PRODUCT_UNIQUE,
  )
}
